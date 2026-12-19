"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Trophy,
  Sparkles,
  X,
  User,
  ArrowRight,
  Loader2,
  Flame,
  Tv,
  Film,
  Check,
  LogIn,
} from "lucide-react";

interface GuestNameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitName: (name: string) => void;
  score: number;
  cluesUsed: number;
  streak?: number;
  onLogin?: () => void;
  initialName?: string;
}

const getBadgeInfo = (scoreValue: number) => {
  if (scoreValue >= 950) return { title: "🎯 Cinephile Psychic", tier: "Top 2%" };
  if (scoreValue >= 800) return { title: "🍿 Film Buff", tier: "Top 15%" };
  if (scoreValue >= 500) return { title: "🎟️ Casual Viewer", tier: "Top 40%" };
  if (scoreValue >= 200) return { title: "🕵️ Desperate Detective", tier: "Survivor" };
  return { title: "🪢 Skin of Teeth", tier: "Survivor" };
};

export default function GuestNameModal({
  isOpen,
  onClose,
  onSubmitName,
  score,
  cluesUsed,
  streak = 0,
  onLogin,
  initialName = "",
}: GuestNameModalProps) {
  const pathname = usePathname();
  const isSeries = pathname?.startsWith("/series");
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  const badge = getBadgeInfo(score);

  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement;
      const stored = localStorage.getItem("40clues_anon_name") || "";
      setName(stored);
      setError(null);
      setIsValidating(false);
      document.body.style.overflow = "hidden";

      const focusable = modalRef.current?.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusable && focusable.length > 0) {
        focusable[0].focus();
      }

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          onClose();
          return;
        }

        if (e.key === "Tab") {
          const focusableElements = modalRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          );
          if (focusableElements && focusableElements.length > 0) {
            const first = focusableElements[0];
            const last = focusableElements[focusableElements.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => {
        document.body.style.overflow = "";
        window.removeEventListener("keydown", handleKeyDown);
        previousActiveElement.current?.focus();
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      onSubmitName("");
      return;
    }
    if (trimmed.length > 25) {
      setError("Name must be 25 characters or fewer.");
      return;
    }

    setIsValidating(true);
    setError(null);

    try {
      const res = await fetch("/api/name/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setError(
          data.error ||
            "This name contains restricted or inappropriate language. Please choose another name."
        );
        setIsValidating(false);
        return;
      }
      onSubmitName(trimmed);
    } catch {
      onSubmitName(trimmed);
    } finally {
      setIsValidating(false);
    }
  };

  const handleGoogleSignIn = () => {
    const trimmed = name.trim();
    if (trimmed && trimmed.length <= 25) {
      try {
        localStorage.setItem("40clues_anon_name", trimmed);
      } catch {}
    }
    if (onLogin) {
      onLogin();
    }
  };

  const handleSkip = () => {
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-name-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in motion-reduce:animate-none duration-200"
    >
      <div
        ref={modalRef}
        className="bg-slate-900 border border-slate-700/90 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl flex flex-col gap-4 relative animate-in zoom-in-95 motion-reduce:animate-none duration-200"
      >
        <button
          onClick={handleSkip}
          className="absolute top-4 right-4 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-100 rounded-xl hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* Header */}
        <div className="flex items-start gap-3 pr-8">
          <div className="p-3 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="guest-name-title"
              className="text-lg sm:text-xl font-black text-slate-100 flex items-center gap-1.5 flex-wrap"
            >
              <span>Victory! Claim Your Spot</span>
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            </h2>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-xs text-slate-400">
                Solved in <strong className="text-slate-200">{cluesUsed}/40 clues</strong> for{" "}
                <strong className="text-amber-400">{score} pts</strong>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 border border-amber-500/30 text-amber-300">
                {badge.title} • {badge.tier}
              </span>
            </div>
          </div>
        </div>

        {/* Form Section with Generous Breathing Room */}
        <form onSubmit={handleSubmit} className="flex flex-col pt-3 sm:pt-4">
          {/* Handle Input Group */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="guest-name-input"
                className="text-xs font-semibold text-slate-200 tracking-wide"
              >
                Leaderboard Detective Handle
              </label>
              {name.trim().length >= 3 && !error && (
                <span
                  className="text-[11px] text-emerald-400 font-medium flex items-center gap-1"
                  aria-hidden="true"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" /> Ready
                </span>
              )}
            </div>

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <input
                id="guest-name-input"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                aria-invalid={!!error}
                aria-describedby={error ? "guest-name-error" : undefined}
                placeholder="e.g. CinemaSleuth, FilmBuff99..."
                maxLength={25}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-700/80 focus:border-amber-400 rounded-xl text-sm font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 transition-all shadow-inner"
              />
            </div>

            {error && (
              <span
                id="guest-name-error"
                role="alert"
                className="block text-[11px] text-rose-400 font-medium pt-0.5"
              >
                {error}
              </span>
            )}
          </div>

          {/* Primary Actions (Right below input with comfortable mt-4 spacing) */}
          <div className="flex flex-col sm:flex-row gap-2.5 mt-4 sm:mt-5">
            <button
              type="submit"
              disabled={isValidating}
              className="flex-1 min-h-[44px] bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-50 text-slate-950 font-black rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {isValidating ? (
                <>
                  <Loader2
                    className="w-4 h-4 animate-spin motion-reduce:animate-none text-slate-950"
                    aria-hidden="true"
                  />
                  <span>Verifying name...</span>
                </>
              ) : (
                <>
                  <span>Post to Today's Board</span>
                  <ArrowRight className="w-4 h-4 text-slate-950" aria-hidden="true" />
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleSkip}
              disabled={isValidating}
              className="min-h-[44px] px-4 bg-slate-800/80 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50 text-slate-400 font-semibold rounded-xl text-xs transition-colors border border-slate-700/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Stay Anonymous
            </button>
          </div>

          {/* Non-intrusive Cloud Sync Footer Note */}
          {onLogin && (
            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3 bg-slate-950/40 rounded-xl px-3.5 py-2.5 border border-slate-800/60">
              <div className="flex items-center gap-2 min-w-0">
                <Flame className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <p className="text-[11px] text-slate-300 truncate">
                  {streak > 0 ? (
                    <span>
                      Streak: <strong className="text-amber-300">{streak} {streak === 1 ? "day" : "days"}</strong> (saved in browser)
                    </span>
                  ) : (
                    <span>Playing as Guest</span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="shrink-0 min-h-[44px] text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 hover:underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg px-2"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Backup with Google</span>
              </button>
            </div>
          )}

          {/* Cross-Promotion Banner */}
          {isSeries ? (
            <div className="mt-3 bg-gradient-to-r from-amber-500/10 via-slate-950/80 to-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-center justify-between gap-2.5 text-left">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                  <Film className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-100 truncate">
                    Want to test your cinema knowledge?
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    Play 40 Clues Cinema Edition
                  </p>
                </div>
              </div>
              <Link
                href="/"
                onClick={onClose}
                className="shrink-0 min-h-[36px] px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] rounded-lg flex items-center gap-1 transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <span>Play</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          ) : (
            <div className="mt-3 bg-gradient-to-r from-sky-500/10 via-slate-950/80 to-sky-500/10 border border-sky-500/30 rounded-xl p-3 flex items-center justify-between gap-2.5 text-left">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400 shrink-0">
                  <Tv className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-100 truncate">
                    Want to test your TV trivia?
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    Play TV Series Edition
                  </p>
                </div>
              </div>
              <Link
                href="/series"
                onClick={onClose}
                className="shrink-0 min-h-[36px] px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-[11px] rounded-lg flex items-center gap-1 transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <span>Play</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}