const EventEmitter = require('events');

// Audio capture modes
const AudioCaptureMode = {
  SYSTEM: 'system',      // System audio (loopback) - for online lectures
  MICROPHONE: 'microphone' // Microphone input - for in-person lectures
};

class AudioService extends EventEmitter {
  constructor() {
    super();
    this.mediaStream = null;
    this.audioContext = null;
    this.workletNode = null;
    this.analyser = null;
    this.isRecording = false;
    this.audioLevel = 0;
    this.animationId = null;
    this.selectedDeviceId = null;
    this.currentMode = AudioCaptureMode.MICROPHONE; // Default to microphone

    // Bluetooth/device change handling
    this.deviceChangeHandler = null;
    this.stateChangeHandler = null;
    this.trackEndedHandlers = [];
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 3;
    this.reconnectDelay = 1000; // Start with 1 second
    this.isReconnecting = false;
  }

  async requestMicrophonePermission() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(t => t.stop());
      return true;
    } catch (error) {
      console.error('Microphone permission denied:', error);
      this.emit('permission-denied', error);
      return false;
    }
  }

  /**
   * Start recording with specified mode and device
   * @param {string} mode - AudioCaptureMode.SYSTEM or AudioCaptureMode.MICROPHONE
   * @param {string} deviceId - Device ID for microphone mode (optional)
   */
  async startRecording(mode = null, deviceId = null) {
    try {
      if (this.isRecording) return false;

      // Use provided mode or fall back to current mode
      const captureMode = mode || this.currentMode;
      this.currentMode = captureMode;

      // Update device if provided
      if (deviceId) {
        this.selectedDeviceId = deviceId;
      }

      console.log(`[AudioService] Starting recording in ${captureMode} mode`);

      // Route to appropriate capture method
      if (captureMode === AudioCaptureMode.SYSTEM) {
        await this.startSystemAudioCapture();
      } else {
        await this.startMicrophoneCapture();
      }

      return true;
    } catch (error) {
      console.error('Failed to start recording:', error);
      this.emit('error', error);
      return false;
    }
  }

  /**
   * Start microphone capture (traditional recording)
   */
  async startMicrophoneCapture() {
    // 1) Acquire mic at native rate (downsample in worklet for best quality)
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: this.selectedDeviceId ? { exact: this.selectedDeviceId } : undefined,
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      }
    });

    // Bluetooth warmup: wait 200ms for device to stabilize
    await new Promise(resolve => setTimeout(resolve, 200));

    await this.setupAudioProcessing();
  }

  /**
   * Start system audio capture (loopback for online lectures)
   */
  async startSystemAudioCapture() {
    try {
      // Request screen/tab sharing with audio
      // Note: Chrome will show screen picker even though we only want audio
      this.mediaStream = await navigator.mediaDevices.getDisplayMedia({
        video: true, // Required by Chrome, we'll mute it immediately
        audio: {
          echoCancellation: false,  // Don't modify playback audio
          noiseSuppression: false,
          autoGainControl: false,
          suppressLocalAudioPlayback: false
        }
      });

      // Mute/remove video track if present (we only want audio)
      const videoTracks = this.mediaStream.getVideoTracks();
      videoTracks.forEach(track => {
        track.enabled = false;
        track.stop();
        this.mediaStream.removeTrack(track);
      });

      // Verify we got an audio track
      const audioTracks = this.mediaStream.getAudioTracks();
      if (audioTracks.length === 0) {
        throw new Error('No audio track in screen capture. Make sure to check "Share audio" in the browser dialog.');
      }

      console.log(`[AudioService] System audio captured: ${audioTracks[0].label}`);
      await this.setupAudioProcessing();
    } catch (error) {
      if (error.name === 'NotAllowedError') {
        throw new Error('Screen share permission denied. Please allow screen/tab sharing to capture system audio.');
      }
      throw error;
    }
  }

  /**
   * Setup audio processing pipeline (common for both modes)
   */
  async setupAudioProcessing() {
    // 2) AudioContext (worklet will resample to 16 kHz)
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

    // Log sample rate info (helpful for debugging)
    console.log(`[AudioService] AudioContext sample rate: ${this.audioContext.sampleRate}Hz`);
    if (this.currentMode === AudioCaptureMode.MICROPHONE) {
      if (this.audioContext.sampleRate !== 48000 && this.audioContext.sampleRate !== 44100) {
        console.warn(`[AudioService] Non-standard sample rate detected (${this.audioContext.sampleRate}Hz). This may indicate Bluetooth audio.`);
        this.emit('bluetooth-detected', this.audioContext.sampleRate);
      }
    }

    // Setup AudioContext state recovery (macOS suspends on Bluetooth changes)
    this.setupAudioContextRecovery();

    // Setup device change detection (microphone mode only)
    if (this.currentMode === AudioCaptureMode.MICROPHONE) {
      this.setupDeviceChangeDetection();
    }

    const source = this.audioContext.createMediaStreamSource(this.mediaStream);

    // 3) Load processor and create node
    await this.audioContext.audioWorklet.addModule('audio-processor.js');
    this.workletNode = new AudioWorkletNode(this.audioContext, 'pcm16-worklet', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 1,
      processorOptions: {
        targetSampleRate: 16000,
        chunkSize: 1600, // 100ms @ 16kHz
      }
    });

    // 4) Level meter analyser
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.8;

    // Connect graph
    source.connect(this.workletNode);
    source.connect(this.analyser);
    // Worklet output is not routed to speakers; no need to connect to destination

    // Setup track ended handlers (for device disconnection)
    this.setupTrackEndedHandlers();

    // 5) Stream PCM Int16 buffers to main
    this.workletNode.port.onmessage = (e) => {
      const { type, payload } = e.data || {};
      if (type === 'pcm16') {
        window.transcription.sendAudio(payload); // payload is a Uint8Array (transferable-friendly)
      } else if (type === 'audioLevel') {
        this.emit('audio-level', e.data.level);
      }
    };

    this.isRecording = true;
    this.reconnectAttempts = 0; // Reset reconnect counter on successful start
    this.monitorAudioLevel();
    this.emit('recording-started', { mode: this.currentMode });
    console.log(`[AudioService] Audio recording (PCM16) started in ${this.currentMode} mode`);
  }

  monitorAudioLevel() {
    if (!this.analyser || !this.isRecording) return;
    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);

    const tick = () => {
      if (!this.isRecording) return;
      this.analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
      const avg = sum / dataArray.length;
      this.audioLevel = Math.round((avg / 255) * 100);
      this.emit('audio-level', this.audioLevel);
      this.animationId = requestAnimationFrame(tick);
    };

    tick();
  }

  async stopRecording() {
    if (!this.isRecording) return false;
    try {
      this.isRecording = false;
      this.isReconnecting = false;

      // Clean up event listeners
      this.cleanupEventListeners();

      if (this.animationId) {
        cancelAnimationFrame(this.animationId);
        this.animationId = null;
      }
      if (this.workletNode) {
        try { this.workletNode.port.postMessage({ type: 'stop' }); } catch {}
        this.workletNode.disconnect();
        this.workletNode = null;
      }
      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach(t => t.stop());
        this.mediaStream = null;
      }
      if (this.audioContext && this.audioContext.state !== 'closed') {
        // Remove state change handler before closing
        if (this.stateChangeHandler) {
          this.audioContext.removeEventListener('statechange', this.stateChangeHandler);
          this.stateChangeHandler = null;
        }
        await this.audioContext.close();
      }
      this.audioContext = null;
      this.analyser = null;
      this.audioLevel = 0;

      this.emit('recording-stopped');
      console.log('Audio recording stopped');
      return true;
    } catch (error) {
      console.error('Failed to stop recording:', error);
      this.emit('error', error);
      return false;
    }
  }

  isCurrentlyRecording() { return this.isRecording; }
  getCurrentAudioLevel() { return this.audioLevel; }

  async checkMicrophoneAvailability() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.some(d => d.kind === 'audioinput');
    } catch (e) {
      console.error('Failed to check microphone availability:', e);
      return false;
    }
  }

  async getAudioInputDevices() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices
        .filter(d => d.kind === 'audioinput')
        .map(d => ({ deviceId: d.deviceId, label: d.label || `Microphone ${d.deviceId.slice(0,8)}...` }));
    } catch (e) {
      console.error('Failed to get audio input devices:', e);
      return [];
    }
  }

  setInputDevice(deviceId) {
    this.selectedDeviceId = deviceId || null;
  }

  // Bluetooth/Device Change Resilience Methods

  setupAudioContextRecovery() {
    if (!this.audioContext) return;

    this.stateChangeHandler = () => {
      // Capture audioContext locally to avoid race conditions if it's nulled during cleanup
      const ctx = this.audioContext;
      if (!ctx) return;

      console.log(`[AudioService] AudioContext state changed: ${ctx.state}`);

      if (ctx.state === 'suspended') {
        console.warn('[AudioService] AudioContext suspended, attempting to resume...');
        ctx.resume()
          .then(() => {
            console.log('[AudioService] AudioContext resumed successfully');
            this.emit('context-resumed');
          })
          .catch(err => {
            console.error('[AudioService] Failed to resume AudioContext:', err);
            this.emit('context-resume-failed', err);
          });
      } else if (ctx.state === 'interrupted') {
        console.warn('[AudioService] AudioContext interrupted (likely Bluetooth device change)');
        this.emit('context-interrupted');
      }
    };

    this.audioContext.addEventListener('statechange', this.stateChangeHandler);
  }

  setupDeviceChangeDetection() {
    if (!navigator.mediaDevices) return;

    this.deviceChangeHandler = async () => {
      console.log('[AudioService] Audio device change detected');
      this.emit('device-changed');

      // If we're recording and a device was selected, attempt reconnection
      if (this.isRecording && !this.isReconnecting) {
        console.log('[AudioService] Attempting to reconnect after device change...');
        await this.handleDeviceDisconnection();
      }
    };

    navigator.mediaDevices.addEventListener('devicechange', this.deviceChangeHandler);
  }

  setupTrackEndedHandlers() {
    if (!this.mediaStream) return;

    this.mediaStream.getTracks().forEach(track => {
      const handler = () => {
        console.warn(`[AudioService] Audio track ended: ${track.label || track.id}`);
        this.emit('track-ended', track);

        if (this.isRecording && !this.isReconnecting) {
          console.log('[AudioService] Attempting to reconnect after track ended...');
          this.handleDeviceDisconnection();
        }
      };

      track.addEventListener('ended', handler);
      this.trackEndedHandlers.push({ track, handler });
    });
  }

  cleanupEventListeners() {
    // Remove device change listener
    if (this.deviceChangeHandler && navigator.mediaDevices) {
      navigator.mediaDevices.removeEventListener('devicechange', this.deviceChangeHandler);
      this.deviceChangeHandler = null;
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

  async handleDeviceDisconnection() {
    if (this.isReconnecting) {
      console.log('[AudioService] Reconnection already in progress, skipping...');
      return;
    }

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[AudioService] Max reconnection attempts reached');
      this.emit('reconnect-failed', new Error('Maximum reconnection attempts exceeded'));
      await this.stopRecording();
      return;
    }

    this.isReconnecting = true;
    this.reconnectAttempts++;

    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1); // Exponential backoff
    console.log(`[AudioService] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    this.emit('reconnecting', { attempt: this.reconnectAttempts, delay });

    await new Promise(resolve => setTimeout(resolve, delay));

    try {
      // Stop current recording without emitting events
      const wasRecording = this.isRecording;
      this.isRecording = false;

      // Clean up current resources
      if (this.workletNode) {
        try { this.workletNode.port.postMessage({ type: 'stop' }); } catch {}
        this.workletNode.disconnect();
        this.workletNode = null;
      }
      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach(t => t.stop());
        this.mediaStream = null;
      }
      if (this.audioContext && this.audioContext.state !== 'closed') {
        // Remove state change handler before closing to prevent handler firing during/after close
        if (this.stateChangeHandler) {
          this.audioContext.removeEventListener('statechange', this.stateChangeHandler);
          this.stateChangeHandler = null;
        }
        await this.audioContext.close();
        this.audioContext = null;
      }

      // Attempt to restart (with same mode and device)
      if (wasRecording) {
        const success = await this.startRecording(this.currentMode, this.selectedDeviceId);

        if (success) {
          console.log('[AudioService] Reconnection successful');
          this.emit('reconnected');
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
        this.emit('reconnect-failed', error);
        await this.stopRecording();
      }
    }
  }

  /**
   * Get current audio capture mode
   */
  getCurrentMode() {
    return this.currentMode;
  }

  /**
   * Set audio capture mode (must stop/restart recording for change to take effect)
   */
  setMode(mode) {
    if (mode !== AudioCaptureMode.SYSTEM && mode !== AudioCaptureMode.MICROPHONE) {
      throw new Error(`Invalid audio mode: ${mode}`);
    }
    this.currentMode = mode;
  }

  destroy() {
    this.stopRecording();
    this.removeAllListeners();
  }
}

module.exports = AudioService;
module.exports.AudioCaptureMode = AudioCaptureMode;
