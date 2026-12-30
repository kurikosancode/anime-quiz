import { useCallback, useEffect, useRef, useState } from "react";
import { playCorrectSound, playFinishSound, playWrongSound } from "../../lib/sound";
import type { Difficulty, QuizQuestion, RoundResult } from "../../types/game";

export type QuizStatus = "idle" | "question" | "answered" | "finished";

interface UseQuizGameOptions {
    questions: QuizQuestion[];
    timeLimitSeconds: number;
    difficulty: Difficulty;
    sound: boolean;
    /** Endless mode: stop after 3 wrong answers instead of a fixed count. */
    endless?: boolean;
    onFinish: (rounds: RoundResult[]) => void;
}

export const ENDLESS_MAX_WRONG = 3;
const ANSWER_REVEAL_MS = 1200;

export function useQuizGame({ questions, timeLimitSeconds, difficulty, sound, endless = false, onFinish }: UseQuizGameOptions) {
    const durationMs = Math.max(1, timeLimitSeconds) * 1000;

    const [status, setStatus] = useState<QuizStatus>("idle");
    const [index, setIndex] = useState(0);
    const [pressed, setPressed] = useState(false);
    const [timeRemainingMs, setTimeRemainingMs] = useState(durationMs);
    const [rounds, setRounds] = useState<RoundResult[]>([]);
    const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);

    const isMountedRef = useRef(true);
    const resolvedRef = useRef(true);
    const roundsRef = useRef<RoundResult[]>([]);
    const questionsRef = useRef<QuizQuestion[]>([]);
    const advanceTimerRef = useRef<number | null>(null);
    const onFinishRef = useRef(onFinish);
    onFinishRef.current = onFinish;
    const soundRef = useRef(sound);
    soundRef.current = sound;

    const current: QuizQuestion | null = questions[index] ?? null;
    const currentRef = useRef<QuizQuestion | null>(null);
    currentRef.current = current;
    questionsRef.current = questions;

    const clearAdvanceTimer = useCallback(() => {
        if (advanceTimerRef.current !== null) {
            window.clearTimeout(advanceTimerRef.current);
            advanceTimerRef.current = null;
        }
    }, []);

    const finishRound = useCallback(
        (chosen: string | null) => {
            const question = currentRef.current;
            if (resolvedRef.current || !question) return;
            resolvedRef.current = true;
            setPressed(true);
            setStatus("answered");
            setTimeRemainingMs(0);

            const correct = chosen === question.correctAnswer;
            setLastCorrect(correct);
            if (soundRef.current) {
                if (correct) playCorrectSound();
                else playWrongSound();
            }

            const round: RoundResult = {
                animeTitle: question.animeTitle,
                characterName: question.characterName,
                correct,
                difficulty,
                timestamp: Date.now(),
            };
            const nextRounds = [...roundsRef.current, round];
            roundsRef.current = nextRounds;
            setRounds(nextRounds);

            const wrongCount = nextRounds.filter((r) => !r.correct).length;
            const isLastQuestion = index + 1 >= questionsRef.current.length;
            const shouldFinish = endless ? wrongCount >= ENDLESS_MAX_WRONG || isLastQuestion : isLastQuestion;

            clearAdvanceTimer();
            advanceTimerRef.current = window.setTimeout(() => {
                if (!isMountedRef.current) return;
                if (shouldFinish) {
                    setStatus("finished");
                    if (soundRef.current) playFinishSound();
                    onFinishRef.current(nextRounds);
                } else {
                    resolvedRef.current = false;
                    setLastCorrect(null);
                    setPressed(false);
                    setIndex((value) => value + 1);
                    setStatus("question");
                }
            }, ANSWER_REVEAL_MS);
        },
        [clearAdvanceTimer, difficulty, endless, index],
    );

    const finishRoundRef = useRef(finishRound);
    finishRoundRef.current = finishRound;

    // Reset when a new question set arrives.
    const loadedForRef = useRef<QuizQuestion[] | null>(null);
    useEffect(() => {
        isMountedRef.current = true;
        if (loadedForRef.current === questions) return;

        if (questions.length === 0) {
            loadedForRef.current = questions;
            setStatus("idle");
            return;
        }
        loadedForRef.current = questions;
        roundsRef.current = [];
        setRounds([]);
        setIndex(0);
        setPressed(false);
        setLastCorrect(null);
        resolvedRef.current = false;
        setTimeRemainingMs(durationMs);
        setStatus("question");

        return () => {
            isMountedRef.current = false;
            clearAdvanceTimer();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [questions]);

    // Round timer: drives progress bar + auto-finish on timeout.
    useEffect(() => {
        if (status !== "question" || !current) return;
        const startedAt = window.performance.now();
        setTimeRemainingMs(durationMs);

        const tick = window.setInterval(() => {
            if (!isMountedRef.current || resolvedRef.current) return;
            setTimeRemainingMs(Math.max(0, durationMs - (window.performance.now() - startedAt)));
        }, 100);
        const timeout = window.setTimeout(() => finishRoundRef.current(null), durationMs);

        return () => {
            window.clearInterval(tick);
            window.clearTimeout(timeout);
        };
    }, [status, current, durationMs]);

    const choose = useCallback(
        (value: string) => {
            if (status !== "question") return;
            finishRound(value);
        },
        [finishRound, status],
    );

    const score = rounds.filter((round) => round.correct).length;
    const wrongCount = rounds.filter((round) => !round.correct).length;

    return {
        status,
        current,
        index,
        pressed,
        lastCorrect,
        timeRemainingMs,
        durationMs,
        rounds,
        score,
        wrongCount,
        choose,
    };
}
