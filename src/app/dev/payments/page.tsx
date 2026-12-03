"use client";

/**
 * Internal payment test harness for the GPay Paystack integration.
 *
 * Talks to the backend's gated dev routes (/api/v1/dev/payments) with a
 * plain fetch and the shared API base URL. These calls deliberately do
 * NOT go through the authenticated axios instance: the page works
 * without a login, and the only credential is the payment test key the
 * server checks via the `x-payment-test-key` header. When test mode is
 * off on the server every route answers 404, which the page surfaces as
 * a banner.
 *
 * Test payments move REAL money through the live merchant account, so
 * amounts stay small. Nothing here writes to the LOGMAS database.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { API_BASE_URL } from "@/config/env";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const TEST_KEY_STORAGE = "payment-test-key";

type DevError = {
  status: number;
  code?: string;
  message: string;
};

type GatewayInitResult = {
  success: boolean;
  data?: { authorization_url?: string; reference?: string };
  error?: string;
};

type DynamicAccountResult = {
  success: boolean;
  data?: {
    accountNumber?: string;
    bankName?: string;
    accountName?: string;
    expiresAt?: string;
  };
  error?: string;
};

type VerifyResult = {
  success: boolean;
  data?: { status?: string; reference?: string; [key: string]: unknown };
  error?: string;
};

type CardResponse = { reference: string; parsed: GatewayInitResult; raw: unknown };
type DynamicResponse = { reference: string; parsed: DynamicAccountResult; raw: unknown };
type AccessResponse = { raw: unknown };
type VerifyResponse = { parsed: VerifyResult; raw: unknown };
type WebhookEvent = {
  receivedAt: string;
  event: string | null;
  reference: string | null;
  body: unknown;
};
type WebhookLogResponse = { events: WebhookEvent[] };

function isDevError(err: unknown): err is DevError {
  return (
    typeof err === "object" &&
    err !== null &&
    "status" in err &&
    "message" in err
  );
}

async function devFetch<T>(
  path: string,
  testKey: string,
  init?: RequestInit,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "x-payment-test-key": testKey,
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw {
      status: 0,
      message: "Could not reach the server. Check the connection and the API base URL.",
    } satisfies DevError;
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Non-JSON response (e.g. a bare 404 from a server without the
    // routes at all) still maps onto the same error handling below.
  }

  if (!res.ok) {
    const envelopeError = (body as { error?: { code?: string; message?: string } } | null)
      ?.error;
    throw {
      status: res.status,
      code: envelopeError?.code,
      message: envelopeError?.message ?? `Request failed (${res.status})`,
    } satisfies DevError;
  }

  return (body as { data: T }).data;
}

function formatNaira(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(amount);
}

function isPaidStatus(status: string | undefined): boolean {
  return typeof status === "string" && status.toLowerCase() === "success";
}

function RawJson({ value, label }: { value: unknown; label?: string }) {
  const [copied, setCopied] = useState(false);
  const text = (() => {
    try {
      return JSON.stringify(value, null, 2) ?? String(value);
    } catch {
      return String(value);
    }
  })();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Copy failed. Select the text manually.");
    }
  };

  return (
    <div className="mt-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">
          {label ?? "Raw response"}
        </span>
        <Button type="button" variant="ghost" size="sm" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-all">
        {text}
      </pre>
    </div>
  );
}

export default function PaymentTestPage() {
  const [testKey, setTestKey] = useState("");
  const [keyLoaded, setKeyLoaded] = useState(false);
  const [testModeOff, setTestModeOff] = useState(false);

  const [amount, setAmount] = useState("100");
  const [email, setEmail] = useState("");

  const [accessLoading, setAccessLoading] = useState(false);
  const [accessRaw, setAccessRaw] = useState<unknown>(null);
  const [accessError, setAccessError] = useState<string | null>(null);

  const [cardLoading, setCardLoading] = useState(false);
  const [cardResult, setCardResult] = useState<CardResponse | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);

  const [dynamicLoading, setDynamicLoading] = useState(false);
  const [dynamicResult, setDynamicResult] = useState<DynamicResponse | null>(null);
  const [dynamicError, setDynamicError] = useState<string | null>(null);

  const [verifyReference, setVerifyReference] = useState("");
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [pollReference, setPollReference] = useState<string | null>(null);
  const pollingRef = useRef(false);

  const [webhookLoading, setWebhookLoading] = useState(false);
  const [webhookEvents, setWebhookEvents] = useState<WebhookEvent[] | null>(null);
  const [webhookError, setWebhookError] = useState<string | null>(null);

  useEffect(() => {
    const stored = window.sessionStorage.getItem(TEST_KEY_STORAGE);
    if (stored) setTestKey(stored);
    setKeyLoaded(true);
  }, []);

  const saveTestKey = (value: string) => {
    setTestKey(value);
    if (value) window.sessionStorage.setItem(TEST_KEY_STORAGE, value);
    else window.sessionStorage.removeItem(TEST_KEY_STORAGE);
  };

  const handleError = useCallback((err: unknown): string => {
    if (isDevError(err)) {
      if (err.status === 404) setTestModeOff(true);
      return err.message;
    }
    return "Something went wrong. Please try again.";
  }, []);

  const runAccess = async () => {
    setAccessLoading(true);
    setAccessError(null);
    try {
      const data = await devFetch<AccessResponse>("/dev/payments/access", testKey);
      setTestModeOff(false);
      setAccessRaw(data.raw);
    } catch (err) {
      setAccessError(handleError(err));
    } finally {
      setAccessLoading(false);
    }
  };

  const parsedAmount = Number(amount);
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount > 0;
  // Hydration gate: the server render and the first client render must be
  // identical, but the test key only exists in sessionStorage after mount.
  // Until keyLoaded flips, every action stays disabled on BOTH renders;
  // afterwards the real !testKey condition takes over.
  const controlsDisabled = !keyLoaded || !testKey;
  const emailValid = email.trim().length > 3 && email.includes("@");

  const startPollingFor = (reference: string) => {
    setVerifyReference(reference);
    setVerifyResult(null);
    setVerifyError(null);
    setPollReference(reference);
  };

  const runCard = async () => {
    setCardLoading(true);
    setCardError(null);
    try {
      const data = await devFetch<CardResponse>("/dev/payments/card", testKey, {
        method: "POST",
        body: JSON.stringify({ amount: parsedAmount, email: email.trim() }),
      });
      setTestModeOff(false);
      setCardResult(data);
      if (data.parsed?.success) {
        toast.success("Checkout created. Open it to pay.");
        startPollingFor(data.reference);
      } else {
        toast.error(data.parsed?.error ?? "GPay could not create the checkout.");
      }
    } catch (err) {
      setCardError(handleError(err));
    } finally {
      setCardLoading(false);
    }
  };

  const runDynamic = async () => {
    setDynamicLoading(true);
    setDynamicError(null);
    try {
      const data = await devFetch<DynamicResponse>("/dev/payments/dynamic", testKey, {
        method: "POST",
        body: JSON.stringify({ amount: parsedAmount, email: email.trim() }),
      });
      setTestModeOff(false);
      setDynamicResult(data);
      if (data.parsed?.success) {
        toast.success("Transfer account created.");
        startPollingFor(data.reference);
      } else {
        toast.error(data.parsed?.error ?? "GPay could not create the account.");
      }
    } catch (err) {
      setDynamicError(handleError(err));
    } finally {
      setDynamicLoading(false);
    }
  };

  const runVerify = useCallback(
    async (reference: string, opts?: { silent?: boolean }) => {
      const ref = reference.trim();
      if (!ref) return;
      if (!opts?.silent) setVerifyLoading(true);
      if (!opts?.silent) setVerifyError(null);
      try {
        const data = await devFetch<VerifyResponse>(
          `/dev/payments/verify/${encodeURIComponent(ref)}`,
          testKey,
        );
        setTestModeOff(false);
        setVerifyResult(data);
        if (isPaidStatus(data.parsed?.data?.status)) {
          setPollReference((current) => (current === ref ? null : current));
          if (!opts?.silent) toast.success("Payment confirmed as paid.");
        }
      } catch (err) {
        const message = handleError(err);
        if (!opts?.silent) setVerifyError(message);
      } finally {
        if (!opts?.silent) setVerifyLoading(false);
      }
    },
    [testKey, handleError],
  );

  // Auto-poll the current test reference until GPay reports it paid.
  useEffect(() => {
    if (!pollReference || !keyLoaded) return;
    if (pollingRef.current) return;
    pollingRef.current = true;
    const id = setInterval(() => {
      void runVerify(pollReference, { silent: true });
    }, 10000);
    return () => {
      pollingRef.current = false;
      clearInterval(id);
    };
  }, [pollReference, keyLoaded, runVerify]);

  const runWebhookLog = async () => {
    setWebhookLoading(true);
    setWebhookError(null);
    try {
      const data = await devFetch<WebhookLogResponse>(
        "/dev/payments/webhook-log",
        testKey,
      );
      setTestModeOff(false);
      setWebhookEvents(data.events ?? []);
    } catch (err) {
      setWebhookError(handleError(err));
    } finally {
      setWebhookLoading(false);
    }
  };

  const currentStatus = verifyResult?.parsed?.data?.status;
  const paid = isPaidStatus(currentStatus);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">Payment Test (GPay Paystack)</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Internal test page for the GPay Paystack integration. Test payments
          move real money through the live merchant account, so keep amounts
          small. Nothing here writes to the LOGMAS database, and settlement of
          a test payment is checked through the Verify section and the webhook
          log below.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          API base: <span className="font-mono">{API_BASE_URL}</span>
        </p>
      </header>

      {testModeOff && (
        <div className="mb-6 rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm">
          <strong>Test mode is not enabled on this server.</strong> The dev
          payment routes answered 404. Set PAYMENT_TEST_ENABLED and
          PAYMENT_TEST_KEY in the backend env, restart the backend, and make
          sure the key below matches.
        </div>
      )}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Test setup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="test-key">Payment test key</Label>
            <Input
              id="test-key"
              type="password"
              autoComplete="off"
              placeholder="Server PAYMENT_TEST_KEY"
              value={testKey}
              onChange={(e) => saveTestKey(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Stored only in this browser tab&apos;s session storage and sent
              as the x-payment-test-key header.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount (naira)</Label>
              <Input
                id="amount"
                type="number"
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Payer email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>1. Access check</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              Confirms the merchant key works against GPay before any payment
              is attempted.
            </p>
            <Button onClick={runAccess} disabled={accessLoading || controlsDisabled}>
              {accessLoading ? "Checking..." : "Check access"}
            </Button>
            {accessError && (
              <p className="mt-3 text-sm text-destructive">{accessError}</p>
            )}
            {accessRaw !== null && <RawJson value={accessRaw} label="GPay raw response" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Card checkout</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              Creates a hosted card checkout for the amount above. The payer
              is charged the amount plus the 1.5 percent card fee.
            </p>
            <Button
              onClick={runCard}
              disabled={cardLoading || controlsDisabled || !amountValid || !emailValid}
            >
              {cardLoading ? "Creating..." : "Create card checkout"}
            </Button>
            {cardError && (
              <p className="mt-3 text-sm text-destructive">{cardError}</p>
            )}
            {cardResult && (
              <div className="mt-4 space-y-2 text-sm">
                <p>
                  Reference:{" "}
                  <span className="font-mono">{cardResult.reference}</span>
                </p>
                {cardResult.parsed?.success &&
                cardResult.parsed.data?.authorization_url ? (
                  <p>
                    <a
                      href={cardResult.parsed.data.authorization_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary underline underline-offset-4"
                    >
                      Open checkout to pay
                    </a>
                  </p>
                ) : (
                  <p className="text-destructive">
                    {cardResult.parsed?.error ?? "Checkout creation failed."}
                  </p>
                )}
                <RawJson value={cardResult.raw} label="GPay raw response" />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3. Dynamic transfer account</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              Creates a one-shot transfer account for the exact amount above,
              with no fee added. Transfer the exact amount to it from any bank
              app before it expires.
            </p>
            <Button
              onClick={runDynamic}
              disabled={dynamicLoading || controlsDisabled || !amountValid || !emailValid}
            >
              {dynamicLoading ? "Creating..." : "Create transfer account"}
            </Button>
            {dynamicError && (
              <p className="mt-3 text-sm text-destructive">{dynamicError}</p>
            )}
            {dynamicResult && (
              <div className="mt-4 space-y-2 text-sm">
                {dynamicResult.parsed?.success && dynamicResult.parsed.data ? (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                    <dt className="text-muted-foreground">Bank</dt>
                    <dd>{dynamicResult.parsed.data.bankName ?? "—"}</dd>
                    <dt className="text-muted-foreground">Account number</dt>
                    <dd className="font-mono">
                      {dynamicResult.parsed.data.accountNumber ?? "—"}
                    </dd>
                    <dt className="text-muted-foreground">Account name</dt>
                    <dd>{dynamicResult.parsed.data.accountName ?? "—"}</dd>
                    <dt className="text-muted-foreground">Amount</dt>
                    <dd>{amountValid ? formatNaira(parsedAmount) : "—"}</dd>
                    <dt className="text-muted-foreground">Reference</dt>
                    <dd className="font-mono">{dynamicResult.reference}</dd>
                    <dt className="text-muted-foreground">Expires</dt>
                    <dd>
                      {dynamicResult.parsed.data.expiresAt
                        ? new Date(
                            dynamicResult.parsed.data.expiresAt,
                          ).toLocaleString()
                        : "—"}
                    </dd>
                  </dl>
                ) : (
                  <p className="text-destructive">
                    {dynamicResult.parsed?.error ?? "Account creation failed."}
                  </p>
                )}
                <RawJson value={dynamicResult.raw} label="GPay raw response" />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>4. Verify a payment</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              Asks GPay for the current state of a reference. After a card or
              transfer test above, this section polls automatically every 10
              seconds until the payment is confirmed.
              {pollReference && !paid && (
                <>
                  {" "}
                  Polling: <span className="font-mono">{pollReference}</span>
                </>
              )}
              {paid && <> Latest status: paid.</>}
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-64 flex-1 space-y-2">
                <Label htmlFor="verify-reference">Reference</Label>
                <Input
                  id="verify-reference"
                  placeholder="TEST-..."
                  value={verifyReference}
                  onChange={(e) => setVerifyReference(e.target.value)}
                />
              </div>
              <Button
                onClick={() => void runVerify(verifyReference)}
                disabled={verifyLoading || controlsDisabled || !verifyReference.trim()}
              >
                {verifyLoading ? "Verifying..." : "Verify now"}
              </Button>
            </div>
            {verifyError && (
              <p className="mt-3 text-sm text-destructive">{verifyError}</p>
            )}
            {verifyResult && (
              <div className="mt-4 space-y-2 text-sm">
                <p>
                  Status:{" "}
                  <span className="font-mono">
                    {verifyResult.parsed?.data?.status ?? "unknown"}
                  </span>
                  {paid && (
                    <span className="ml-2 font-medium text-green-600">
                      PAID
                    </span>
                  )}
                </p>
                {verifyResult.parsed?.error && (
                  <p className="text-destructive">{verifyResult.parsed.error}</p>
                )}
                <RawJson value={verifyResult.raw} label="GPay raw response" />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>5. Webhook arrivals</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              Notifications GPay has sent to this server for TEST- references.
              Make a test payment, wait a few seconds, then refresh.
            </p>
            <Button
              variant="outline"
              onClick={runWebhookLog}
              disabled={webhookLoading || controlsDisabled}
            >
              {webhookLoading ? "Loading..." : "Refresh webhook log"}
            </Button>
            {webhookError && (
              <p className="mt-3 text-sm text-destructive">{webhookError}</p>
            )}
            {webhookEvents !== null && webhookEvents.length === 0 && (
              <p className="mt-3 text-sm text-muted-foreground">
                No webhook arrivals recorded yet.
              </p>
            )}
            {webhookEvents && webhookEvents.length > 0 && (
              <ul className="mt-4 space-y-3">
                {webhookEvents.map((event, index) => (
                  <li
                    key={`${event.receivedAt}-${index}`}
                    className="rounded-md border p-3 text-sm"
                  >
                    <p>
                      <span className="text-muted-foreground">Received:</span>{" "}
                      {new Date(event.receivedAt).toLocaleString()}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Event:</span>{" "}
                      {event.event ?? "—"}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Reference:</span>{" "}
                      <span className="font-mono">{event.reference ?? "—"}</span>
                    </p>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                        Raw payload
                      </summary>
                      <RawJson value={event.body} label="Webhook body" />
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
