"use client";
import { useCallback } from "react";
import { useAudio } from "@/components/providers/Audio";

const frequencies = { tap: 520, take: 660, success: 784, fail: 180, event: 110 };

export function useSceneSound() {
  const { playCue } = useAudio();
  return useCallback((cue: keyof typeof frequencies) => playCue(frequencies[cue]), [playCue]);
}
