// src/renderer/audio/audioService.js

/**
 * Browser audio service for recording microphone input
 */

export function createBrowserAudioService() {
  return {
    async requestMicrophonePermission() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
        return true;
      } catch (error) {
        return false;
      }
    },

    async startRecording() {
      try {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });

        console.log('Microphone access granted, starting audio processing...');

        // Use the proven ScriptProcessor approach with optimizations
        return this.startRecordingFallback();

      } catch (error) {
        console.error('Failed to get microphone access:', error);
        return false;
      }
    },

    async startRecordingFallback() {
      console.log('Using ScriptProcessor fallback');
      try {
        // Use Web Audio API with ScriptProcessor fallback
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
          sampleRate: 16000
        });

        this.source = this.audioContext.createMediaStreamSource(this.mediaStream);
        this.gainNode = this.audioContext.createGain();
        this.gainNode.gain.value = window.micGain || 1.0;
        this.processor = this.audioContext.createScriptProcessor(1024, 1, 1); // Reduced buffer size

        this.processor.onaudioprocess = (event) => {
          const inputBuffer = event.inputBuffer;
          const inputData = inputBuffer.getChannelData(0);

          // Optimized conversion
          const pcmData = new Int16Array(inputData.length);
          for (let i = 0; i < inputData.length; i++) {
            const sample = Math.max(-1, Math.min(1, inputData[i]));
            pcmData[i] = sample < 0 ? (sample * 32768) | 0 : (sample * 32767) | 0;
          }

          if (window.electronAPI) {
            console.log(`Fallback: sending ${pcmData.length} samples`);
            window.electronAPI.sendAudioData(Array.from(new Uint8Array(pcmData.buffer)));
          }
        };

        this.source.connect(this.gainNode);
        this.gainNode.connect(this.processor);
        this.processor.connect(this.audioContext.destination);

        this.isRecording = true;
        return true;
      } catch (error) {
        console.error('Fallback recording failed:', error);
        return false;
      }
    },

    stopRecording() {
      if (this.processor) {
        // Clean up AudioWorklet port listeners
        if (this.processor.port) {
          this.processor.port.onmessage = null;
        }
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
      return true;
    },

    isCurrentlyRecording() {
      return this.isRecording || false;
    }
  };
}
