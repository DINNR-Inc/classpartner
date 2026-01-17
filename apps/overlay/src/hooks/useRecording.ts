import { useState, useCallback, useRef, useEffect } from 'react';

/**
 * Browser AudioService implementation with anti-aliased audio resampling
 *
 * **Resampling Approach:**
 * Uses windowed-sinc FIR low-pass filter to prevent aliasing during downsampling.
 *
 * - **Why anti-aliasing is needed:** When downsampling (e.g., 48kHz → 16kHz), frequencies
 *   above the new Nyquist rate (8kHz) will alias into lower frequencies, causing artifacts.
 *
 * - **Implementation:** Before downsampling, applies a windowed-sinc FIR filter with:
 *   - Cutoff at new Nyquist frequency (0.5 / ratio)
 *   - Hamming window for spectral shaping
 *   - Kernel size adapts to downsample ratio (larger ratio = wider filter)
 *   - Normalized to preserve DC gain
 *
 * - **Performance:** Lightweight in-house solution, no external dependencies.
 *   Filter applied only when downsampling (fromRate > toRate), bypassed for upsampling.
 *
 * - **Testing:** See __tests__/resampling.test.ts for validation scenarios:
 *   - Common Bluetooth scenarios (48kHz/8kHz → 16kHz)
 *   - Aliasing prevention verification
 *   - Frequency preservation tests
 *
 * For production use with critical audio quality requirements, consider integrating
 * a professional-grade resampler library (e.g., libsamplerate-js).
 */
// Audio capture modes
type AudioCaptureMode = 'system' | 'microphone';

class AudioService {
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private isRecording = false;
  private actualSampleRate: number = 16000;
  private needsResampling: boolean = false;
  private currentMode: AudioCaptureMode = 'microphone'; // Default to microphone

  // Bluetooth/device change handling
  private currentDeviceId?: string;
  private deviceChangeHandler?: () => void;
  private stateChangeHandler?: () => void;
  private trackEndedHandlers: Array<{ track: MediaStreamTrack; handler: () => void }> = [];
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private isReconnecting = false;
  private reconnectDelay = 1000;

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
   * Apply a simple FIR low-pass filter to prevent aliasing during downsampling.
   * Uses a windowed-sinc approach with Hamming window for anti-aliasing.
   * @param inputData Audio samples to filter
   * @param ratio Downsample ratio (fromRate / toRate)
   * @returns Filtered audio samples
   */
  private applyAntiAliasingFilter(inputData: Float32Array, ratio: number): Float32Array {
    // Calculate filter kernel size based on downsample ratio
    // Larger ratios need wider filters to prevent aliasing
    const kernelSize = Math.min(Math.ceil(ratio * 8), 64) | 1; // Ensure odd size, cap at 64
    const halfKernel = Math.floor(kernelSize / 2);

    // Cutoff frequency at Nyquist of target rate (0.5 / ratio)
    const cutoff = 0.5 / ratio;

    // Build windowed-sinc FIR filter kernel with Hamming window
    const kernel = new Float32Array(kernelSize);
    let kernelSum = 0;
    for (let i = 0; i < kernelSize; i++) {
      const x = i - halfKernel;
      // Sinc function
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * cutoff * x) / (Math.PI * cutoff * x);
      // Hamming window
      const window = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (kernelSize - 1));
      kernel[i] = sinc * window * cutoff;
      kernelSum += kernel[i];
    }

    // Normalize kernel to preserve DC gain
    for (let i = 0; i < kernelSize; i++) {
      kernel[i] /= kernelSum;
    }

    // Apply convolution
    const buffer = new ArrayBuffer(inputData.length * Float32Array.BYTES_PER_ELEMENT);
    const filtered = new Float32Array(buffer);

    for (let i = 0; i < inputData.length; i++) {
      let sum = 0;
      for (let j = 0; j < kernelSize; j++) {
        const sampleIndex = i - halfKernel + j;
        // Handle boundaries with clamping
        const sample = inputData[Math.max(0, Math.min(sampleIndex, inputData.length - 1))] || 0;
        sum += sample * kernel[j];
      }
      filtered[i] = sum;
    }

    return filtered;
  }

  /**
   * Resample audio from one sample rate to another with anti-aliasing.
   * Uses windowed-sinc FIR low-pass filter to prevent aliasing during downsampling,
   * followed by linear interpolation for sample rate conversion.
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

    // Apply anti-aliasing filter when downsampling to prevent frequency folding
    const sourceData = ratio > 1 ? this.applyAntiAliasingFilter(inputData, ratio) : inputData;

    const outputLength = Math.round(inputData.length / ratio);
    // Create ArrayBuffer first, then Float32Array from it to ensure ArrayBuffer type
    const buffer = new ArrayBuffer(outputLength * Float32Array.BYTES_PER_ELEMENT);
    const output = new Float32Array(buffer);

    for (let i = 0; i < outputLength; i++) {
      const srcIndex = i * ratio;
      const srcIndexFloor = Math.floor(srcIndex);
      const fraction = srcIndex - srcIndexFloor;

      const sample1 = sourceData[srcIndexFloor] || 0;
      const sample2 = sourceData[Math.min(srcIndexFloor + 1, sourceData.length - 1)] || 0;

      // Linear interpolation
      output[i] = sample1 + (sample2 - sample1) * fraction;
    }

    return output;
  }


  /**
   * Start audio recording with specified mode
   */
  async startRecording(deviceId?: string, micGain: number = 1.0, mode?: AudioCaptureMode): Promise<boolean> {
    try {
      if (this.isRecording) return false;

      // Use provided mode or fall back to current mode
      const captureMode = mode || this.currentMode;
      this.currentMode = captureMode;

      // Route to appropriate capture method
      if (captureMode === 'system') {
        return await this.startSystemAudioCapture(micGain);
      } else {
        return await this.startMicrophoneCapture(deviceId, micGain);
      }
    } catch (error) {
      console.error('Failed to start recording:', error);
      return false;
    }
  }

  /**
   * Start microphone capture (traditional recording)
   */
  private async startMicrophoneCapture(deviceId?: string, micGain: number = 1.0): Promise<boolean> {
    this.currentDeviceId = deviceId;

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

    // Bluetooth warmup: wait 200ms for device to stabilize
    await new Promise(resolve => setTimeout(resolve, 200));

    await this.setupAudioProcessing(micGain);
    return true;
  }

  /**
   * Start system audio capture (loopback for online lectures)
   * Uses electron-audio-loopback package which leverages ScreenCaptureKit on macOS
   *
   * Supported platforms:
   * - macOS 12.3+ (via ScreenCaptureKit)
   * - Windows 10+
   * - Linux (with PulseAudio)
   *
   * Note: First time usage on macOS will prompt for screen recording permission
   */
  private async startSystemAudioCapture(micGain: number = 1.0): Promise<boolean> {
    try {
      // Check if electronAPI is available
      if (!window.electronAPI?.enableLoopbackAudio || !window.electronAPI?.disableLoopbackAudio) {
        throw new Error('System audio loopback not available. Please update your Electron app.');
      }

      // Enable loopback audio mode
      await window.electronAPI.enableLoopbackAudio();

      // Request display media with audio
      // On macOS, this will trigger the screen recording permission prompt (first time only)
      // The user should select any screen/window - we only need the audio stream
      this.mediaStream = await navigator.mediaDevices.getDisplayMedia({
        video: true, // Required by the API
        audio: true  // This will be the system audio
      });

      // Disable loopback audio mode (cleanup)
      await window.electronAPI.disableLoopbackAudio();

      // Remove video track (we only want audio)
      const videoTracks = this.mediaStream.getVideoTracks();
      videoTracks.forEach(track => {
        track.stop();
        this.mediaStream!.removeTrack(track);
      });

      // Verify we got an audio track
      const audioTracks = this.mediaStream.getAudioTracks();
      if (audioTracks.length === 0) {
        throw new Error('No audio track captured.\n\nPlease ensure:\n1. You selected a screen/window\n2. Screen recording permission is granted in System Settings');
      }

      await this.setupAudioProcessing(micGain);
      return true;
    } catch (error: any) {
      console.error('[AudioService] System audio capture failed:', error);

      // Cleanup: disable loopback mode if it was enabled
      try {
        if (window.electronAPI?.disableLoopbackAudio) {
          await window.electronAPI.disableLoopbackAudio();
        }
      } catch (cleanupError) {
        console.warn('[AudioService] Failed to cleanup loopback mode:', cleanupError);
      }

      // Handle specific errors
      if (error.name === 'NotAllowedError') {
        throw new Error(
          'Screen recording permission denied.\n\n' +
          'To use system audio mode:\n' +
          '1. Grant screen recording permission when prompted\n' +
          '2. Or enable it in System Settings > Privacy & Security > Screen Recording\n' +
          '3. Restart the app after granting permission\n\n' +
          'Alternatively, use Microphone mode in Settings.'
        );
      }

      if (error.name === 'NotSupportedError') {
        throw new Error(
          'System audio capture is not supported on this system.\n\n' +
          'Requirements:\n' +
          '- macOS 12.3+ (Monterey or later)\n' +
          '- Windows 10+\n' +
          '- Linux with PulseAudio\n\n' +
          'Please switch to Microphone mode in Settings.'
        );
      }

      // Generic error
      throw new Error(`System audio capture failed: ${error.message}\n\nPlease try Microphone mode in Settings.`);
    }
  }

  /**
   * Setup audio processing pipeline (common for both modes)
   */
  private async setupAudioProcessing(micGain: number = 1.0): Promise<void> {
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

    // Setup AudioContext state recovery (macOS suspends on Bluetooth changes)
    this.setupAudioContextRecovery();

    // Setup device change detection (microphone mode only)
    if (this.currentMode === 'microphone') {
      this.setupDeviceChangeDetection();
    }

    this.source = this.audioContext.createMediaStreamSource(this.mediaStream!);
    this.gainNode = this.audioContext.createGain();
    this.gainNode.gain.value = micGain;
    this.processor = this.audioContext.createScriptProcessor(1024, 1, 1);

    // Setup track ended handlers (for device disconnection)
    this.setupTrackEndedHandlers();

    this.processor.onaudioprocess = (event) => {
      const inputBuffer = event.inputBuffer;
      const rawInputData = inputBuffer.getChannelData(0);

      // Resample to 16kHz if needed (e.g., AirPods forcing 8kHz)
      const inputData = this.needsResampling
        ? this.resample(rawInputData, this.actualSampleRate, 16000)
        : rawInputData;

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
    this.reconnectAttempts = 0; // Reset reconnect counter on successful start
  }

  getSampleRateInfo(): { actualRate: number; needsResampling: boolean } {
    return {
      actualRate: this.actualSampleRate,
      needsResampling: this.needsResampling,
    };
  }

  stopRecording() {
    this.isRecording = false;
    this.isReconnecting = false;

    // Clean up event listeners
    this.cleanupEventListeners();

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
      // Remove state change handler before closing
      if (this.stateChangeHandler) {
        this.audioContext.removeEventListener('statechange', this.stateChangeHandler);
        this.stateChangeHandler = undefined;
      }
      this.audioContext.close();
      this.audioContext = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
  }

  isCurrentlyRecording(): boolean {
    return this.isRecording;
  }

  updateGain(gain: number) {
    if (this.gainNode) {
      this.gainNode.gain.value = gain;
    }
  }

  // Bluetooth/Device Change Resilience Methods

  private setupAudioContextRecovery() {
    if (!this.audioContext) return;

    this.stateChangeHandler = () => {
      console.log(`[AudioService] AudioContext state changed: ${this.audioContext?.state}`);

      if (this.audioContext?.state === 'suspended') {
        console.warn('[AudioService] AudioContext suspended, attempting to resume...');
        this.audioContext.resume()
          .then(() => {
            console.log('[AudioService] AudioContext resumed successfully');
          })
          .catch(err => {
            console.error('[AudioService] Failed to resume AudioContext:', err);
          });
      } else if (this.audioContext?.state === 'interrupted') {
        console.warn('[AudioService] AudioContext interrupted (likely Bluetooth device change)');
      }
    };

    this.audioContext.addEventListener('statechange', this.stateChangeHandler);
  }

  private setupDeviceChangeDetection() {
    if (!navigator.mediaDevices) return;

    this.deviceChangeHandler = async () => {
      console.log('[AudioService] Audio device change detected');

      // If we're recording, attempt reconnection
      if (this.isRecording && !this.isReconnecting) {
        console.log('[AudioService] Attempting to reconnect after device change...');
        await this.handleDeviceDisconnection();
      }
    };

    navigator.mediaDevices.addEventListener('devicechange', this.deviceChangeHandler);
  }

  private setupTrackEndedHandlers() {
    if (!this.mediaStream) return;

    this.mediaStream.getTracks().forEach(track => {
      const handler = () => {
        console.warn(`[AudioService] Audio track ended: ${track.label || track.id}`);

        if (this.isRecording && !this.isReconnecting) {
          console.log('[AudioService] Attempting to reconnect after track ended...');
          this.handleDeviceDisconnection();
        }
      };

      track.addEventListener('ended', handler);
      this.trackEndedHandlers.push({ track, handler });
    });
  }

  private cleanupEventListeners() {
    // Remove device change listener
    if (this.deviceChangeHandler && navigator.mediaDevices) {
      navigator.mediaDevices.removeEventListener('devicechange', this.deviceChangeHandler);
      this.deviceChangeHandler = undefined;
    }

    // Remove track ended handlers
    this.trackEndedHandlers.forEach(({ track, handler }) => {
      try {
        track.removeEventListener('ended', handler);
      } catch (e) {
        // Track may already be stopped
      }
    });
    this.trackEndedHandlers = [];
  }

  private async handleDeviceDisconnection() {
    if (this.isReconnecting) {
      console.log('[AudioService] Reconnection already in progress, skipping...');
      return;
    }

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[AudioService] Max reconnection attempts reached');
      this.stopRecording();
      return;
    }

    this.isReconnecting = true;
    this.reconnectAttempts++;

    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1); // Exponential backoff
    console.log(`[AudioService] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    await new Promise(resolve => setTimeout(resolve, delay));

    try {
      // Save state
      const deviceId = this.currentDeviceId;
      const wasRecording = this.isRecording;
      const currentGain = this.gainNode?.gain.value || 1.0;
      this.isRecording = false;

      // Clean up current resources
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
        this.mediaStream.getTracks().forEach(t => t.stop());
        this.mediaStream = null;
      }

      // Attempt to restart (preserve mode)
      if (wasRecording) {
        const success = await this.startRecording(deviceId, currentGain, this.currentMode);

        if (success) {
          console.log('[AudioService] Reconnection successful');
          this.isReconnecting = false;
        } else {
          throw new Error('Failed to restart recording');
        }
      } else {
        this.isReconnecting = false;
      }
    } catch (error) {
      console.error('[AudioService] Reconnection failed:', error);
      this.isReconnecting = false;

      // Try again if we haven't exceeded max attempts
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        await this.handleDeviceDisconnection();
      } else {
        this.stopRecording();
      }
    }
  }
}

export function useRecording() {
  const [isRecording, setIsRecording] = useState(false);
  const [micGain, setMicGain] = useState(1.0);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sampleRateWarning, setSampleRateWarning] = useState<string | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const audioServiceRef = useRef<AudioService>(new AudioService());
  const elapsedTimeRef = useRef(0);

  // Track elapsed time while recording - continues from where it left off on pause/resume
  useEffect(() => {
    if (!isRecording) return;

    // Don't reset - continue from current elapsed time
    const interval = setInterval(() => {
      setElapsedTime(prev => {
        const newValue = prev + 1;
        elapsedTimeRef.current = newValue;
        return newValue;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRecording]);

  // Reset timer - called when overlay closes or explicitly needed
  const resetTimer = useCallback(() => {
    setElapsedTime(0);
    elapsedTimeRef.current = 0;
  }, []);

  const startRecording = useCallback(async (deviceId?: string) => {
    if (!window.transcription || !window.electronAPI) {
      console.error('Electron APIs not available');
      return false;
    }

    try {
      // Get audio mode from settings
      let audioMode: 'system' | 'microphone' = 'microphone'; // Default
      if ((window as any).audioMode) {
        try {
          const mode = await (window as any).audioMode.getMode();
          if (mode === 'system' || mode === 'microphone') {
            audioMode = mode;
          }
        } catch (error) {
          console.warn('[Recording] Failed to get audio mode from settings, using default (microphone):', error);
        }
      }

      // Check permission based on mode
      if (audioMode === 'microphone') {
        const hasPermission = await audioServiceRef.current.requestMicrophonePermission();
        if (!hasPermission) {
          throw new Error('Microphone permission denied');
        }
      }
      // For system audio, permission will be requested during getDisplayMedia()

      // Start Deepgram transcription
      const result = await window.transcription.start();
      if (!result.success) {
        throw new Error(result.error || 'Failed to start transcription');
      }

      setCurrentSessionId(result.sessionId || null);

      // Start audio recording with mode
      const audioStarted = await audioServiceRef.current.startRecording(deviceId, micGain, audioMode);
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
      // Capture elapsed time before stopping (use ref for accuracy)
      const finalElapsedSeconds = elapsedTimeRef.current;

      setIsRecording(false);

      // Stop audio recording
      audioServiceRef.current.stopRecording();

      // Stop Deepgram transcription and send elapsed time
      if (window.electronAPI) {
        await window.electronAPI.stopTranscription(finalElapsedSeconds);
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
    elapsedTime,
    startRecording,
    stopRecording,
    updateMicGain,
    resetTimer,
  };
}
