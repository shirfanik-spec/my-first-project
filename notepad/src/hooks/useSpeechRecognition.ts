import { useCallback, useEffect, useRef, useState } from 'react';
import { SpeechLang } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface UseSpeechRecognitionOptions {
  lang: SpeechLang;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onEndClean: () => void;
  onErrorToast: (message: string) => void;
}

export function useSpeechRecognition({
  lang,
  onInterim,
  onFinal,
  onEndClean,
  onErrorToast,
}: UseSpeechRecognitionOptions) {
  const [isListening, setIsListening] = useState(false);
  const [supported] = useState(() => getSpeechCtor() !== null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const langRef = useRef<SpeechLang>(lang);

  const callbacksRef = useRef({ onInterim, onFinal, onEndClean, onErrorToast });
  callbacksRef.current = { onInterim, onFinal, onEndClean, onErrorToast };

  const stop = useCallback(() => {
    shouldKeepListeningRef.current = false;
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onend = null;
      rec.onerror = null;
      rec.onresult = null;
      try {
        rec.stop();
      } catch {
        // ignore if already stopped
      }
    }
    setIsListening(false);
    callbacksRef.current.onEndClean();
  }, []);

  const startWithLang = useCallback((targetLang: SpeechLang) => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      callbacksRef.current.onErrorToast(
        'Voice typing is not supported in this browser. Try Chrome, Edge, or Safari.'
      );
      return;
    }

    // Stop any previous instance cleanly
    if (recognitionRef.current) {
      const old = recognitionRef.current;
      old.onend = null;
      old.onerror = null;
      old.onresult = null;
      try {
        old.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = targetLang;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setIsListening(true);
    };

    rec.onresult = (event) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalText += piece;
        } else {
          interim += piece;
        }
      }
      if (finalText) {
        callbacksRef.current.onFinal(finalText);
      }
      callbacksRef.current.onInterim(interim);
    };

    rec.onerror = (event) => {
      const err = event.error;
      if (err === 'aborted') return;
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        shouldKeepListeningRef.current = false;
        callbacksRef.current.onErrorToast(
          'Microphone permission denied. Allow microphone access in your browser settings.'
        );
        setIsListening(false);
        callbacksRef.current.onEndClean();
      } else if (err === 'audio-capture') {
        shouldKeepListeningRef.current = false;
        callbacksRef.current.onErrorToast('No microphone was found on this device.');
        setIsListening(false);
        callbacksRef.current.onEndClean();
      } else if (err === 'network') {
        shouldKeepListeningRef.current = false;
        callbacksRef.current.onErrorToast(
          'Voice recognition requires a network connection right now.'
        );
        setIsListening(false);
        callbacksRef.current.onEndClean();
      } else if (err === 'no-speech') {
        // Soft ignore — browser may end silently and auto-restart if continuous
      }
    };

    rec.onend = () => {
      callbacksRef.current.onEndClean();
      if (shouldKeepListeningRef.current) {
        // Gently restart for continuous dictation on browsers that auto-stop
        try {
          rec.start();
          return;
        } catch {
          // fall through to clean stop
        }
      }
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = rec;
    shouldKeepListeningRef.current = true;
    try {
      rec.start();
    } catch {
      shouldKeepListeningRef.current = false;
      setIsListening(false);
      recognitionRef.current = null;
      callbacksRef.current.onErrorToast('Could not start voice dictation. Please try again.');
    }
  }, []);

  const toggle = useCallback(() => {
    if (isListening) {
      stop();
    } else {
      startWithLang(langRef.current);
    }
  }, [isListening, startWithLang, stop]);

  const start = useCallback(() => {
    if (!isListening) {
      startWithLang(langRef.current);
    }
  }, [isListening, startWithLang]);

  // Restart seamlessly when user switches EN ↔ ML while actively listening
  useEffect(() => {
    const prev = langRef.current;
    langRef.current = lang;
    if (prev !== lang && isListening) {
      startWithLang(lang);
    }
  }, [lang, isListening, startWithLang]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      const rec = recognitionRef.current;
      if (rec) {
        rec.onend = null;
        try {
          rec.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return { isListening, supported, start, stop, toggle };
}
