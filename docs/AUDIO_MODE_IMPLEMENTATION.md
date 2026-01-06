# Audio Mode Implementation Plan
## Dual Audio Capture: System Audio + Microphone

**Created:** 2026-01-04
**Status:** Planning
**Priority:** High

---

## 🎯 Objective

Enable users to transcribe audio from TWO distinct sources:
1. **System Audio (Loopback)** - Capture audio playing through speakers/headphones (online lectures, videos)
2. **Microphone Input** - Capture environmental audio (in-person lectures)

---

## 📋 Requirements

### Scenario 1: Online Lecture (System Audio)
- **Use Case:** Student watching YouTube lecture with AirPods
- **Need:** Transcribe audio playing through AirPods (video audio)
- **NOT:** Transcribe AirPods microphone
- **Implementation:** Screen/tab audio capture

### Scenario 2: In-Person Lecture (Microphone)
- **Use Case:** Student in lecture hall
- **Need:** Transcribe professor speaking via laptop mic
- **Implementation:** Traditional microphone capture (existing)

---

## 🏗️ Architecture

### Audio Capture Modes

```
┌─────────────────────────────────────────────────────────────┐
│                    AUDIO SERVICE                             │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌─────────────────────┐      ┌──────────────────────┐      │
│  │  SYSTEM AUDIO MODE  │      │  MICROPHONE MODE     │      │
│  ├─────────────────────┤      ├──────────────────────┤      │
│  │ • getDisplayMedia() │      │ • getUserMedia()     │      │
│  │ • Chrome tab audio  │      │ • Device selection   │      │
│  │ • Screen audio      │      │ • AirPods mic, etc.  │      │
│  │ • No echo cancel    │      │ • Echo cancellation  │      │
│  └─────────────────────┘      └──────────────────────┘      │
│           │                              │                    │
│           └──────────┬───────────────────┘                    │
│                      ▼                                        │
│           ┌─────────────────────┐                            │
│           │  Unified Processing │                            │
│           │  • AudioWorklet     │                            │
│           │  • PCM16 conversion │                            │
│           │  • Deepgram stream  │                            │
│           └─────────────────────┘                            │
└─────────────────────────────────────────────────────────────┘
```

---

## 📝 Implementation Checklist

### Phase 1: Backend Infrastructure ✅

#### 1.1 Settings Storage
- [ ] Add `audioMode` setting ('system' | 'microphone')
- [ ] Add `selectedMicrophoneId` setting
- [ ] Update electron-store schema
- [ ] Add IPC handlers for audio mode

**Files:**
- `/src/main/ipc/settingsHandlers.js`
- `/src/main/core/constants.js`

#### 1.2 Audio Service Enhancements
- [ ] Add `AudioCaptureMode` enum
- [ ] Implement `startSystemAudioCapture()` method
- [ ] Implement `startMicrophoneCapture()` method (refactor existing)
- [ ] Add unified `startRecording(mode, deviceId)` entry point
- [ ] Handle mode switching (stop → restart with new mode)
- [ ] Add error handling for permission denials

**Files:**
- `/src/services/audio.js`

#### 1.3 IPC Bridge
- [ ] Expose `getAudioInputDevices()` to renderer
- [ ] Expose `setAudioMode()` to renderer
- [ ] Expose `setInputDevice()` to renderer
- [ ] Add events for device changes

**Files:**
- `/src/preload.js`
- `/src/main/ipc/index.js`

---

### Phase 2: Audio Capture Implementation ✅

#### 2.1 System Audio Capture
- [ ] Implement `getDisplayMedia()` with audio-only
- [ ] Handle Chrome tab audio sharing
- [ ] Handle entire screen audio sharing
- [ ] Add fallback for browsers without systemAudio support
- [ ] Test with various media sources (YouTube, Zoom, local videos)

**Technical Details:**
```javascript
const stream = await navigator.mediaDevices.getDisplayMedia({
  video: false, // Audio only (Chrome will still show screen picker)
  audio: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    suppressLocalAudioPlayback: false
  }
});
```

**Challenges:**
- Chrome requires video: true even for audio-only (workaround: mute video track)
- Browser prompts user to select screen/tab
- Not all browsers support systemAudio flag

#### 2.2 Microphone Capture (Enhancement)
- [ ] Refactor existing implementation into dedicated method
- [ ] Ensure device switching works seamlessly
- [ ] Maintain Bluetooth device handling
- [ ] Keep echo cancellation for mics

**Files:**
- `/src/services/audio.js` (lines 37-119)

---

### Phase 3: UI/UX Implementation ✅

#### 3.1 Settings Page - Audio Mode Selector
- [ ] Add "Audio Source" section
- [ ] Add radio group: "System Audio" vs "Microphone"
- [ ] Add microphone device dropdown (conditional: only show in mic mode)
- [ ] Add help text explaining each mode
- [ ] Add permission status indicators
- [ ] Store selections in settings

**Component Structure:**
```tsx
<Card>
  <CardHeader>
    <CardTitle>Audio Source</CardTitle>
  </CardHeader>
  <CardContent>
    {/* Mode Selector */}
    <RadioGroup value={audioMode} onValueChange={handleModeChange}>
      <RadioGroupItem value="system">
        System Audio (for online lectures)
      </RadioGroupItem>
      <RadioGroupItem value="microphone">
        Microphone (for in-person lectures)
      </RadioGroupItem>
    </RadioGroup>

    {/* Device Selector (conditional) */}
    {audioMode === 'microphone' && (
      <Select value={selectedMic} onValueChange={handleDeviceChange}>
        {devices.map(device => (
          <SelectItem key={device.deviceId}>{device.label}</SelectItem>
        ))}
      </Select>
    )}
  </CardContent>
</Card>
```

**Files:**
- `/apps/dashboard/src/app/(dashboard)/settings/page.tsx`

#### 3.2 Settings Provider Updates
- [ ] Add audio mode state management
- [ ] Add device enumeration
- [ ] Add device change listeners
- [ ] Sync with electron-store

**Files:**
- `/apps/dashboard/src/lib/settings/provider.tsx` (if exists)
- Or inline in settings page

#### 3.3 Recording UI Indicators
- [ ] Show current audio mode in overlay window
- [ ] Add icon indicator (🎧 for system, 🎤 for mic)
- [ ] Show device name in status bar
- [ ] Add visual feedback when switching modes

**Files:**
- `/apps/overlay/src/components/` (if overlay app exists)
- Or main renderer UI

---

### Phase 4: Error Handling & Edge Cases ✅

#### 4.1 Permission Handling
- [ ] Detect when screen share permission denied
- [ ] Show helpful error messages
- [ ] Guide users to grant permissions (macOS/Windows instructions)
- [ ] Handle permission revocation during recording

#### 4.2 Device Change Handling
- [ ] Handle Bluetooth device disconnect during recording
- [ ] Auto-reconnect or gracefully fail
- [ ] Notify user of audio source changes
- [ ] Update device list when devices added/removed

#### 4.3 Browser Compatibility
- [ ] Test on Chrome/Chromium (primary)
- [ ] Test on Edge
- [ ] Add graceful degradation for unsupported browsers
- [ ] Show warning if systemAudio not supported

---

### Phase 5: Testing & Validation ✅

#### 5.1 System Audio Testing
- [ ] Test with YouTube videos
- [ ] Test with Zoom/Teams meetings
- [ ] Test with local video files
- [ ] Test with Spotify/Apple Music
- [ ] Verify AirPods Pro audio capture
- [ ] Verify other Bluetooth headphones

#### 5.2 Microphone Testing
- [ ] Test laptop built-in mic
- [ ] Test USB microphone
- [ ] Test Bluetooth headset mic (AirPods)
- [ ] Test wireless headset mic
- [ ] Verify echo cancellation works

#### 5.3 Mode Switching Testing
- [ ] Switch from system → mic during recording
- [ ] Switch from mic → system during recording
- [ ] Verify no audio gaps
- [ ] Verify proper cleanup

#### 5.4 Edge Case Testing
- [ ] Start with Bluetooth, then disconnect device
- [ ] Revoke permissions mid-recording
- [ ] Close browser screen-share picker without selecting
- [ ] Multiple audio devices connected simultaneously

---

## 🔧 Technical Specifications

### Audio Capture Parameters

**System Audio:**
```javascript
{
  sampleRate: 16000,
  channelCount: 1,
  echoCancellation: false,  // Don't modify playback audio
  noiseSuppression: false,
  autoGainControl: false,
  suppressLocalAudioPlayback: false
}
```

**Microphone:**
```javascript
{
  sampleRate: 16000,
  channelCount: 1,
  echoCancellation: true,   // Clean up environmental noise
  noiseSuppression: true,
  autoGainControl: true,
  deviceId: selectedDeviceId
}
```

### Settings Schema

```javascript
{
  audioMode: 'system' | 'microphone',  // Default: 'microphone'
  selectedMicrophoneId: string | null, // Device ID
  lastUsedSystemAudioMode: boolean,    // Remember preference
}
```

---

## 🚨 Known Limitations & Workarounds

### Limitation 1: Chrome Video Requirement
**Issue:** Chrome requires `video: true` even for audio-only capture
**Workaround:** Request video, immediately mute/hide video track, extract audio only

### Limitation 2: Browser Prompt Required
**Issue:** User must manually select screen/tab for system audio
**Workaround:** Show clear instructions, remember last choice (Chrome only)

### Limitation 3: No Background System Audio
**Issue:** Can't capture system audio without user interaction
**Workaround:** Require explicit user action to start system audio mode

### Limitation 4: macOS Permissions
**Issue:** macOS requires Screen Recording permission for system audio
**Workaround:** Show permission instructions with screenshots

---

## 📦 Dependencies

### Existing
- `navigator.mediaDevices.getUserMedia()` ✅
- `navigator.mediaDevices.enumerateDevices()` ✅
- `AudioWorkletNode` ✅
- `electron-store` ✅

### New
- `navigator.mediaDevices.getDisplayMedia()` (built-in)
- No additional npm packages needed

---

## 🎨 UI Mockup

### Settings Page

```
┌─────────────────────────────────────────────────────────────┐
│ Settings                                                     │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│ 🎵 Audio Source                                             │
│ ┌──────────────────────────────────────────────────────────┐│
│ │ Choose how you want to capture audio:                   ││
│ │                                                           ││
│ │ ○ System Audio (Loopback)                               ││
│ │   Transcribe audio playing through your speakers/       ││
│ │   headphones (e.g., online lectures, YouTube videos)    ││
│ │                                                           ││
│ │ ● Microphone                                             ││
│ │   Transcribe environmental audio (e.g., in-person       ││
│ │   lectures, meetings)                                    ││
│ │                                                           ││
│ │   Select Microphone:                                     ││
│ │   ┌────────────────────────────────────────────┐        ││
│ │   │ MacBook Pro Microphone              ▼      │        ││
│ │   └────────────────────────────────────────────┘        ││
│ │   Available: MacBook Pro Microphone                     ││
│ │             AirPods Pro (Connected)                      ││
│ │             External USB Mic                             ││
│ └──────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### Recording Indicator

```
┌────────────────────────────────────┐
│ 🔴 Recording                        │
│ 🎧 System Audio (Chrome Tab)       │  ← Shows current mode
└────────────────────────────────────┘
```

---

## 🔄 Implementation Order

1. **Phase 1.1-1.3** - Backend infrastructure (settings, IPC)
2. **Phase 2.2** - Refactor existing mic capture
3. **Phase 2.1** - Implement system audio capture
4. **Phase 3.1** - Build settings UI
5. **Phase 3.2-3.3** - UI state management & indicators
6. **Phase 4** - Error handling
7. **Phase 5** - Testing

**Estimated Time:** 6-8 hours of focused development

---

## ✅ Success Criteria

- [ ] User can select "System Audio" and transcribe YouTube videos
- [ ] User can select "Microphone" and transcribe live lectures
- [ ] Device switching works without app restart
- [ ] Clear error messages for permission issues
- [ ] Audio quality maintained in both modes
- [ ] Works with AirPods and other Bluetooth devices
- [ ] Settings persist across app restarts

---

## 📚 References

- [MDN: getDisplayMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia)
- [Chrome: Screen Capture](https://developer.chrome.com/docs/web-platform/screen-sharing-controls/)
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [Electron: desktopCapturer](https://www.electronjs.org/docs/latest/api/desktop-capturer)

---

**End of Plan**
