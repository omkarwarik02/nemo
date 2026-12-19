import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import * as Speech from 'expo-speech';
import { ApiError } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { onboardingService } from '@/services/onboarding';

export type VoiceStatus = 'idle' | 'recording' | 'processing' | 'heard' | 'unclear' | 'error';

const OPTIONS: RecordingOptions = { ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true };
const MAX_MS = 20000;
const MIN_MS = 600;

/**
 * Record → upload → structured answer, for one question at a time.
 * The result is never saved here: the screen shows it for confirmation first.
 */
export function useVoiceAnswer(questionId: string, onValue: (value: unknown) => void) {
  const recorder = useAudioRecorder(OPTIONS);
  const rec = useAudioRecorderState(recorder, 80);
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [transcript, setTranscript] = useState('');
  const [message, setMessage] = useState('');
  const busy = useRef(false);
  const onValueRef = useRef(onValue);
  useEffect(() => {
    onValueRef.current = onValue;
  }, [onValue]);

  const reset = useCallback(() => {
    setStatus('idle');
    setTranscript('');
    setMessage('');
  }, []);

  const start = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setStatus('error');
        setMessage('I need microphone access to hear you. You can turn it on in Settings, or just type.');
        haptics.warning();
        return;
      }
      await Speech.stop();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      haptics.press();
      setTranscript('');
      setMessage('');
      setStatus('recording');
    } catch {
      setStatus('error');
      setMessage("I couldn't start the microphone. Try again, or type your answer.");
    } finally {
      busy.current = false;
    }
  }, [recorder]);

  const stop = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const duration = recorder.getStatus().durationMillis ?? 0;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      haptics.tap();
      const uri = recorder.uri;
      if (!uri || duration < MIN_MS) {
        setStatus('unclear');
        setMessage('That was a bit quick! Tap the mic, say your answer, then tap again.');
        return;
      }
      setStatus('processing');
      const result = await onboardingService.voiceAnswer(questionId, uri);
      setTranscript(result.transcript);
      if (result.understood) {
        onValueRef.current(result.value);
        setStatus('heard');
        haptics.success();
      } else {
        setMessage(result.clarification);
        setStatus('unclear');
        haptics.warning();
      }
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof ApiError ? err.message : 'Something went wrong. Try again, or type your answer.');
      haptics.error();
    } finally {
      busy.current = false;
    }
  }, [recorder, questionId]);

  // Safety net: stop long recordings automatically.
  // (The screen keys this hook by question, so it starts fresh for each one.)
  useEffect(() => {
    if (status !== 'recording') return;
    const t = setTimeout(() => void stop(), MAX_MS);
    return () => clearTimeout(t);
  }, [status, stop]);

  // Don't leave the mic running if the screen goes away mid-recording.
  useEffect(() => {
    return () => {
      if (recorder.isRecording) void recorder.stop().catch(() => {});
    };
  }, [recorder]);

  /** Mic level 0..1 from metering (dBFS, roughly -60..0). */
  const level = status === 'recording' && typeof rec.metering === 'number' ? Math.min(Math.max((rec.metering + 60) / 60, 0), 1) : 0;

  return { status, transcript, message, level, durationMs: rec.durationMillis ?? 0, start, stop, reset };
}
