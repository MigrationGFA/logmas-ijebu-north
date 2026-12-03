"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Landmark,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  invoicesService,
  type DynamicAccountResponse,
} from "@/services/apiInvoice";

type Phase = "idle" | "creating" | "active" | "paid" | "expired";

/** How often an active account re-checks the shared verify route. */
const POLL_INTERVAL_MS = 10_000;

interface DynamicAccountPanelProps {
  /**
   * Mints a fresh dynamic account. Each surface supplies its own door
   * (authenticated invoice door on the dashboard, public door on /pay).
   * Called again for a replacement when an account expires unpaid.
   */
  createAccount: () => Promise<DynamicAccountResponse>;
  /** Runs once, the moment verify reports the transfer as paid. */
  onPaid: (account: DynamicAccountResponse) => void;
  createLabel?: string;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/**
 * "Transfer (instant account)" payment option for an existing invoice.
 *
 * Creates a one-shot virtual account (30-minute expiry), displays the
 * transfer details with a live countdown, and polls
 * GET /payments/verify/:reference until the transfer settles — the same
 * verify route the card flow returns through. Settlement is automatic;
 * there is no proof upload and no treasurer step.
 */
export function DynamicAccountPanel({
  createAccount,
  onPaid,
  createLabel = "Generate transfer account",
}: DynamicAccountPanelProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [account, setAccount] = useState<DynamicAccountResponse | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [isChecking, setIsChecking] = useState(false);

  const accountRef = useRef<DynamicAccountResponse | null>(null);
  const paidRef = useRef(false);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  const copy = (v: string, label: string) => {
    navigator.clipboard?.writeText(v);
    toast.success(`${label} copied`);
  };

  const checkPaid = useCallback(async (manual: boolean) => {
    const acc = accountRef.current;
    if (!acc || paidRef.current) return;
    if (manual) setIsChecking(true);
    try {
      const res = await invoicesService.verifyPayment(acc.reference);
      if (res.status === "confirmed" || res.status === "success") {
        paidRef.current = true;
        setPhase("paid");
        onPaidRef.current(acc);
      } else if (manual) {
        toast.info(
          "Payment not confirmed yet. If you just sent the transfer, give it a few seconds and check again.",
        );
      }
    } catch {
      // Background polls stay silent; only a manual check reports failure.
      if (manual) {
        toast.error("Could not check the payment status. Please try again.");
      }
    } finally {
      if (manual) setIsChecking(false);
    }
  }, []);

  const create = useCallback(async () => {
    setPhase("creating");
    try {
      const acc = await createAccount();
      accountRef.current = acc;
      paidRef.current = false;
      setAccount(acc);
      setRemainingMs(new Date(acc.expiresAt).getTime() - Date.now());
      setPhase("active");
    } catch (err: any) {
      accountRef.current = null;
      setAccount(null);
      setPhase("idle");
      toast.error(
        err?.message ||
          "Could not generate a transfer account. Please try again.",
      );
    }
  }, [createAccount]);

  // Countdown + verify polling while an account is live. Both stop the
  // moment the account is paid or the countdown runs out.
  useEffect(() => {
    if (!account || phase !== "active") return;
    const expiresAtMs = new Date(account.expiresAt).getTime();
    const countdown = setInterval(() => {
      const remaining = expiresAtMs - Date.now();
      setRemainingMs(remaining);
      if (remaining <= 0) setPhase("expired");
    }, 1000);
    const poll = setInterval(() => {
      void checkPaid(false);
    }, POLL_INTERVAL_MS);
    return () => {
      clearInterval(countdown);
      clearInterval(poll);
    };
  }, [account, phase, checkPaid]);

  if (phase === "idle" || phase === "creating") {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Get a one-time bank account for this invoice and transfer the exact
          amount from any bank app. The account is reserved for this payment
          only and your payment confirms automatically, no proof upload
          needed.
        </p>
        <Button
          className="w-full"
          onClick={() => void create()}
          disabled={phase === "creating"}
        >
          {phase === "creating" ? (
            <>
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> Generating
              account...
            </>
          ) : (
            <>
              <Landmark className="h-4 w-4 mr-1.5" /> {createLabel}
            </>
          )}
        </Button>
      </div>
    );
  }

  if (phase === "paid") {
    return (
      <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-3 space-y-1.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Payment confirmed
        </div>
        <p className="text-xs text-muted-foreground">
          Your transfer has been received and confirmed. Your official
          receipt follows.
        </p>
      </div>
    );
  }

  if (!account) return null;

  if (phase === "expired") {
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" /> This
            transfer account has expired
          </div>
          <p className="text-xs text-muted-foreground">
            The 30 minutes ran out before your transfer was confirmed. Do
            not send money to the expired account number. Generate a new
            account to get a fresh number and a new 30 minutes.
          </p>
        </div>
        <Button className="w-full" onClick={() => void create()}>
          <RefreshCw className="h-4 w-4 mr-1.5" /> Generate a new account
        </Button>
      </div>
    );
  }

  // phase === "active"
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Transfer{" "}
        <span className="font-semibold text-foreground">
          &#8358;{account.amount.toLocaleString()}
        </span>{" "}
        to the account below before the timer runs out. Your payment
        confirms automatically once the transfer lands.
      </p>

      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-2xl font-mono font-bold">
            {account.accountNumber}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {account.bankName} &bull; {account.accountName}
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => copy(account.accountNumber, "Account number")}
        >
          <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy
        </Button>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">Transfer reference</span>
        <span className="flex items-center gap-2">
          <span className="font-mono font-semibold">{account.reference}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => copy(account.reference, "Reference")}
          >
            <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy
          </Button>
        </span>
      </div>

      <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Clock className="h-3.5 w-3.5" /> Time left to transfer
        </span>
        <span className="font-mono font-bold text-sm">
          {formatCountdown(remainingMs)}
        </span>
      </div>

      {account.message && (
        <p className="text-xs text-muted-foreground">{account.message}</p>
      )}

      <Button
        variant="outline"
        className="w-full"
        onClick={() => void checkPaid(true)}
        disabled={isChecking}
      >
        {isChecking ? (
          <>
            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Checking
            payment status...
          </>
        ) : (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> I have sent the
            transfer
          </>
        )}
      </Button>
      <p className="text-[11px] text-muted-foreground text-center">
        This page also checks for your transfer automatically every few
        seconds.
      </p>
    </div>
  );
}
