# Audio Mode Testing Instructions

## 🎯 Quick Test: System Audio (YouTube through AirPods)

### Steps:

1. **Change Audio Mode:**
   - Open the app
   - Navigate to Settings (or Dashboard → Settings)
   - Scroll to the **"Audio"** section
   - Select **"System Audio (Loopback)"** radio button
   - Confirm the setting saved (should stay selected)

2. **Prepare YouTube Video:**
   - Open YouTube in your browser
   - Find any video (recommend: short educational video)
   - **Connect your AirPods** (or any Bluetooth headphones)
   - Set system audio output to AirPods
   - Start playing the video (pause it for now)

3. **Start Recording:**
   - In the ClassPartner overlay, click **Start Recording** (🔴 button)
   - Browser will prompt: **"Share your screen"**
   - **IMPORTANT:** Select the **Chrome Tab** playing YouTube
   - **CRITICAL:** Check the box **"Share audio"** (or "Share tab audio")
   - Click **"Share"**

4. **Verify System Audio Capture:**
   - Resume YouTube video playback
   - Watch the **Live Transcript** panel
   - You should see transcription of the **video audio** (not your voice)
   - The transcript should match what's being said in the video

5. **Success Criteria:**
   ✅ Transcription shows video content (not "Hello?" or environmental sounds)
   ✅ Audio plays through AirPods normally
   ✅ No microphone input being captured

---

## 🐛 Troubleshooting

### Issue: Still Getting Microphone Input

**Cause:** Audio mode not applied

**Fix:**
1. Stop recording
2. Go to Settings → Audio
3. Verify "System Audio (Loopback)" is selected
4. Close settings
5. Restart recording
6. When browser prompts, **make sure "Share audio" is checked**

### Issue: No Audio Track Error

**Error:** "No audio track in screen capture"

**Fix:**
- When sharing screen, **check "Share audio"** or "Share tab audio"
- Make sure YouTube tab is actively playing audio
- Try selecting "Entire Screen" instead of specific tab

### Issue: Browser Doesn't Show Screen Picker

**Cause:** Permission already denied

**Fix:**
- Click the camera icon in browser address bar
- Reset permissions for ClassPartner
- Reload the app
- Try again

---

## 📊 What to Check in Console Logs

When testing, open DevTools (Help → Toggle Developer Tools) and look for:

```
[Recording] Starting with audio mode: system
[AudioService] Starting recording in system mode
[AudioService] System audio captured: Chrome Tab
[AudioService] Audio recording started in system mode
```

If you see `microphone mode` instead, the settings aren't being read correctly.

---

## 🎤 Test: Microphone Mode

### Steps:

1. **Change Audio Mode:**
   - Settings → Audio
   - Select **"Microphone"** radio button
   - (Optional) Select specific mic from dropdown

2. **Start Recording:**
   - Click Start Recording
   - Should start immediately (no screen picker)

3. **Speak:**
   - Say something clearly
   - Check transcript shows your speech

4. **Success Criteria:**
   ✅ No screen sharing prompt
   ✅ Transcription shows your voice
   ✅ Works like before (traditional behavior)

---

## 🔄 Test: Mode Switching

1. Start recording in **Microphone** mode → Verify it works
2. Stop recording
3. Change to **System Audio** mode in Settings
4. Start recording → Verify screen picker appears
5. Stop recording
6. Change back to **Microphone** mode
7. Start recording → Verify no screen picker

✅ Should work without app restart

---

## 📝 Expected Log Sequence (System Audio)

```
[Recording] Starting with audio mode: system
[AudioService] Starting recording in system mode
[AudioService] System audio captured: Chrome Tab - YouTube
[AUDIO] Using native sample rate: 48000Hz
[AudioService] Audio recording started in system mode
[DG final] q= good
[DG final] q= good
...transcription continues...
```

---

## ⚠️ Known Limitations

1. **Chrome shows screen picker even for audio-only**
   - Expected behavior (Chrome limitation)
   - Video track is stopped immediately

2. **Manual screen selection required**
   - Cannot auto-start system audio
   - User must select tab/screen each time

3. **Permission prompt every time**
   - Browser security prevents remembering screen share
   - User must select + check "Share audio" each recording

---

## 🎉 Success Indicators

✅ YouTube video transcribed correctly through AirPods
✅ No "Hello?" or microphone noise in transcript
✅ Audio plays through headphones normally
✅ Can switch modes without restart
✅ Settings persist across app restarts

---

**Need Help?** Check console logs for errors or DM with screenshots!
