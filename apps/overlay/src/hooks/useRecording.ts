import { useState, useCallback, useRef, useEffect } from 'react';

// Browser AudioService implementation (from original renderer.js)
class AudioService {
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private isRecording = false;
  private actualSampleRate: number = 16000;
  private needsResampling: boolean = false;

  async requestMicrophonePermission(): Promise<boolean> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      return true;
    } catch (error) {
      console.error('Microphone permission denied:', error);
      return false;
    }
  }

  /**
   * Resample audio from one sample rate to another using linear interpolation
   * @param inputData Audio samples at original sample rate
   * @param fromRate Original sample rate
   * @param toRate Target sample rate (16000)
   * @returns Resampled audio at target sample rate
   */
  private resample(inputData: Float32Array, fromRate: number, toRate: number): Float32Array {
    if (fromRate === toRate) {
      return inputData;
    }

    const ratio = fromRate / toRate;
    const outputLength = Math.round(inputData.length / ratio);
    const output = new Float32Array(outputLength);

    for (let i = 0; i < outputLength; i++) {
      const srcIndex = i * ratio;
      const srcIndexFloor = Math.floor(srcIndex);
      const fraction = srcIndex - srcIndexFloor;

      const sample1 = inputData[srcIndexFloor] || 0;
      const sample2 = inputData[Math.min(srcIndexFloor + 1, inputData.length - 1)] || 0;

      // Linear interpolation
      output[i] = sample1 + (sample2 - sample1) * fraction;
    }

    return output;
  }


  async startRecording(deviceId?: string, micGain: number = 1.0): Promise<boolean> {
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Use ScriptProcessor for audio processing
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 16000,
      });

      // Detect actual sample rate (may differ from requested due to hardware constraints)
      this.actualSampleRate = this.audioContext.sampleRate;
      this.needsResampling = this.actualSampleRate !== 16000;

      // Log audio configuration
      if (this.needsResampling) {
        console.warn(
          `[AUDIO] Sample rate mismatch: requested 16000Hz, got ${this.actualSampleRate}Hz. ` +
          `Resampling will be applied. This typically occurs with Bluetooth headphones.`
        );
      } else {
        console.log(`[AUDIO] Using native sample rate: ${this.actualSampleRate}Hz`);
      }

      this.source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.gainNode = this.audioContext.createGain();
      this.gainNode.gain.value = micGain;
      this.processor = this.audioContext.createScriptProcessor(1024, 1, 1);

      this.processor.onaudioprocess = (event) => {
        const inputBuffer = event.inputBuffer;
        let inputData = inputBuffer.getChannelData(0);

        // Resample to 16kHz if needed (e.g., AirPods forcing 8kHz)
        if (this.needsResampling) {
          inputData = this.resample(inputData, this.actualSampleRate, 16000);
        }

        // Convert to PCM16
        const pcmData = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const sample = Math.max(-1, Math.min(1, inputData[i]));
          pcmData[i] = sample < 0 ? (sample * 32768) | 0 : (sample * 32767) | 0;
        }

        // Send to Deepgram via Electron
        if (window.electronAPI) {
          window.electronAPI.sendAudioData(Array.from(new Uint8Array(pcmData.buffer)));
        }
      };

      this.source.connect(this.gainNode);
      this.gainNode.connect(this.processor);
      this.processor.connect(this.audioContext.destination);

      this.isRecording = true;
      return true;
    } catch (error) {
      console.error('Failed to start recording:', error);
      return false;
    }
  }

  getSampleRateInfo(): { actualRate: number; needsResampling: boolean } {
    return {
      actualRate: this.actualSampleRate,
      needsResampling: this.needsResampling,
    };
  }

  stopRecording() {
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
      this.audioContext = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    this.isRecording = false;
  }

  isCurrentlyRecording(): boolean {
    return this.isRecording;
  }

  updateGain(gain: number) {
    if (this.gainNode) {
      this.gainNode.gain.value = gain;
    }
  }
}

export function useRecording() {
  const [isRecording, setIsRecording] = useState(false);
  const [micGain, setMicGain] = useState(1.0);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sampleRateWarning, setSampleRateWarning] = useState<string | null>(null);
  const audioServiceRef = useRef<AudioService>(new AudioService());

  const startRecording = useCallback(async (deviceId?: string) => {
    if (!window.transcription || !window.electronAPI) {
      console.error('Electron APIs not available');
      return false;
    }

    try {
      // Check microphone permission
      const hasPermission = await audioServiceRef.current.requestMicrophonePermission();
      if (!hasPermission) {
        throw new Error('Microphone permission denied');
      }

      // Start Deepgram transcription
      const result = await window.transcription.start();
      if (!result.success) {
        throw new Error(result.error || 'Failed to start transcription');
      }

      setCurrentSessionId(result.sessionId || null);

      // Start audio recording
      const audioStarted = await audioServiceRef.current.startRecording(deviceId, micGain);
      if (!audioStarted) {
        await window.electronAPI.stopTranscription();
        throw new Error('Failed to start audio recording');
      }

      // Check sample rate and set warning if resampling is needed
      const { actualRate, needsResampling } = audioServiceRef.current.getSampleRateInfo();
      if (needsResampling && actualRate < 16000) {
        const warning = `⚠️ Low audio quality detected (${actualRate}Hz). Bluetooth headphones may reduce transcription accuracy. Consider using wired headphones for better results.`;
        setSampleRateWarning(warning);
        console.warn(warning);
      } else {
        setSampleRateWarning(null);
      }

      setIsRecording(true);
      return true;
    } catch (error) {
      console.error('Failed to start recording:', error);
      setIsRecording(false);
      return false;
    }
  }, [micGain]);

  const stopRecording = useCallback(async () => {
    try {
      setIsRecording(false);

      // Stop audio recording
      audioServiceRef.current.stopRecording();

      // Stop Deepgram transcription
      if (window.electronAPI) {
        const result = await window.electronAPI.stopTranscription();
        console.log('Session ended:', result);
      }

      setCurrentSessionId(null);
      setSampleRateWarning(null);
      return true;
    } catch (error) {
      console.error('Failed to stop recording:', error);
      return false;
    }
  }, []);

  const updateMicGain = useCallback((gain: number) => {
    setMicGain(gain);
    audioServiceRef.current.updateGain(gain);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioServiceRef.current.isCurrentlyRecording()) {
        audioServiceRef.current.stopRecording();
      }
    };
  }, []);

  return {
    isRecording,
    micGain,
    currentSessionId,
    sampleRateWarning,
    startRecording,
    stopRecording,
    updateMicGain,
  };
}
