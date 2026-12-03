// app/pay/[id]/page.tsx
"use client";
import React, { useCallback, useRef, useState } from "react";
import { useInvoicePayment } from "@/hooks/queries/useInvoices";
import {
  invoicesService,
  type DynamicAccountResponse,
} from "@/services/apiInvoice";
import { getAuthToken } from "@/lib/api";
import { stashPendingPayment } from "@/config/paymentGateway";
import { CreditCard, Landmark, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DynamicAccountPanel } from "@/components/payments/DynamicAccountPanel";

type PayView = "choose" | "card" | "dynamic";

export default function PayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  // Logged-in payers keep the account door, exactly as before.
  const { initializeOnlinePayment, isInitializingPayment } =
    useInvoicePayment(id, id);
  const [view, setView] = useState<PayView>("choose");
  const [needsEmail, setNeedsEmail] = useState(false);
  const [emailFor, setEmailFor] = useState<"card" | "dynamic">("card");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  // The email a payer typed into the capture form, kept so a regenerated
  // dynamic account does not ask for it a second time.
  const emailRef = useRef("");
  // Resolver for the promise a dynamic-account creation is waiting on
  // while the email capture form is on screen.
  const emailResolverRef = useRef<((value: string) => void) | null>(null);

  // Payers who arrive from an SMS link have no account: the public door
  // starts the payment against the invoice itself. Paystack needs an
  // email, taken from the collection record where one exists; when it
  // does not, the payer is asked for it here.
  const startPublic = useCallback(
    async (emailValue?: string) => {
      setStarting(true);
      setError(null);
      try {
        const response = await invoicesService.initializePublicInvoicePayment(
          id,
          emailValue,
        );
        stashPendingPayment(response.reference, "paystack");
        window.location.href = response.paymentUrl;
      } catch (err: any) {
        if (err?.backendCode === "EMAIL_REQUIRED") {
          setEmailFor("card");
          setNeedsEmail(true);
        } else {
          setError(
            err?.message ||
              "We could not start this payment. Please contact the field officer who sent you this link.",
          );
        }
      } finally {
        setStarting(false);
      }
    },
    [id],
  );

  const startCard = useCallback(() => {
    setView("card");
    setError(null);
    if (getAuthToken()) {
      initializeOnlinePayment();
    } else {
      void startPublic();
    }
  }, [initializeOnlinePayment, startPublic]);

  // Show the email capture form and wait for the payer to submit it.
  const requestEmail = useCallback(() => {
    return new Promise<string>((resolve) => {
      emailResolverRef.current = resolve;
      setEmailFor("dynamic");
      setNeedsEmail(true);
    });
  }, []);

  // Dynamic account creation for this page: the account door for
  // logged-in payers, the public door (with the same EMAIL_REQUIRED
  // capture-and-retry as card) for everyone else.
  const createDynamicAccount =
    useCallback(async (): Promise<DynamicAccountResponse> => {
      if (getAuthToken()) {
        return invoicesService.createDynamicAccount(id);
      }
      try {
        return await invoicesService.createPublicDynamicAccount(
          id,
          emailRef.current || undefined,
        );
      } catch (err: any) {
        if (err?.backendCode === "EMAIL_REQUIRED") {
          const entered = await requestEmail();
          return invoicesService.createPublicDynamicAccount(id, entered);
        }
        throw err;
      }
    }, [id, requestEmail]);

  // A confirmed dynamic transfer ends where a card payment ends: the
  // shared result page, with the reference stashed the same way.
  const handleDynamicPaid = useCallback((account: DynamicAccountResponse) => {
    stashPendingPayment(account.reference, "paystack");
    window.location.href = `/payment/result?reference=${encodeURIComponent(account.reference)}`;
  }, []);

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    emailRef.current = email;
    setNeedsEmail(false);
    if (emailFor === "dynamic" && emailResolverRef.current) {
      const resolve = emailResolverRef.current;
      emailResolverRef.current = null;
      resolve(email);
    } else {
      void startPublic(email);
    }
  };

  let content: React.ReactNode;

  if (error) {
    content = (
      <div className="flex items-center justify-center min-h-screen p-4">
        <p className="max-w-sm text-center text-sm text-muted-foreground">
          {error}
        </p>
      </div>
    );
  } else if (view === "card") {
    // Card chosen: the gateway redirect is on its way (or the hook is
    // surfacing its own error toast).
    content = (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2">Redirecting to payment gateway...</p>
      </div>
    );
  } else if (view === "dynamic") {
    content = (
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-background p-6">
          <div className="space-y-1">
            <h1 className="text-base font-semibold">
              Transfer (instant account)
            </h1>
            <p className="text-sm text-muted-foreground">Invoice {id}</p>
          </div>
          <DynamicAccountPanel
            createAccount={createDynamicAccount}
            onPaid={handleDynamicPaid}
          />
          <Button
            type="button"
            variant="ghost"
            className="w-full text-xs"
            onClick={() => setView("choose")}
          >
            Other payment options
          </Button>
        </div>
      </div>
    );
  } else {
    content = (
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-background p-6">
          <div className="space-y-1">
            <h1 className="text-base font-semibold">Pay invoice {id}</h1>
            <p className="text-sm text-muted-foreground">
              Choose how you want to pay.
            </p>
          </div>
          <Button
            type="button"
            className="w-full"
            onClick={startCard}
            disabled={starting || isInitializingPayment}
          >
            <CreditCard className="h-4 w-4 mr-1.5" /> Pay by card
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setView("dynamic")}
          >
            <Landmark className="h-4 w-4 mr-1.5" /> Transfer (instant account)
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      {content}
      {/* Email capture renders as an overlay, not a screen swap: a
          dynamic-account creation may be waiting on it, and its panel
          must stay mounted for the retried creation to land in. */}
      {needsEmail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4">
          <form
            className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-background p-6 shadow-lg"
            onSubmit={handleEmailSubmit}
          >
            <div className="space-y-1">
              <h1 className="text-base font-semibold">One more detail</h1>
              <p className="text-sm text-muted-foreground">
                Enter your email address to continue to the{" "}
                {emailFor === "dynamic" ? "transfer" : "card"} payment. Your
                receipt will be sent there.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="payer-email">Email address</Label>
              <Input
                id="payer-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={starting}>
              {starting ? "Starting payment..." : "Continue to payment"}
            </Button>
          </form>
        </div>
      )}
    </>
  );
}
