import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, X, Inbox, RefreshCw, AlertTriangle, Pencil } from "lucide-react";
import { StaffShell } from "@/components/staff-shell";
import { approvePayment, listPayments, rejectPayment, retryScreening } from "@/fns/admin.functions";
import { formatINR } from "@/lib/fees";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/payments")({
  head: () => ({ meta: [{ title: "Payment verification — Cambridge@INARA Admin" }, { name: "description", content: "Payment verification — Admin management and review." }, { property: "og:title", content: "Payment verification — Cambridge@INARA Admin" }, { property: "og:description", content: "Payment verification — Admin management and review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <StaffShell need={["admin"]}>
      <Payments />
    </StaffShell>
  ),
});

type Status = "SUBMITTED" | "APPROVED" | "REJECTED";

function Payments() {
  const [status, setStatus] = useState<Status>("SUBMITTED");
  const list = useServerFn(listPayments);
  const approve = useServerFn(approvePayment);
  const reject = useServerFn(rejectPayment);
  const retry = useServerFn(retryScreening);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["payments", status], queryFn: () => list({ data: { status } }), refetchInterval: 20_000 });
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [kind, setKind] = useState<"REJECT" | "CORRECTION">("REJECT");
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [bankChecked, setBankChecked] = useState(false);
  const [note, setNote] = useState("");

  async function doApprove() {
    const id = confirming;
    if (!id) return;
    if (!bankChecked) return void toast.error("Tick the box once you've checked the receiving account");
    if (note.trim().length < 3) return void toast.error("Add a short verification note");
    setBusy(id);
    try {
      const r = await approve({ data: { id, bankChecked: true, note } });
      toast.success(`Payment confirmed · ticket ${r.ticket_code}`);
      setConfirming(null);
      setBankChecked(false);
      setNote("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    }
  }
  async function doReject(): Promise<void> {
    if (!rejecting) return;
    if (reason.trim().length < 3) {
      toast.error("Enter a reason");
      return;
    }
    setBusy(rejecting);
    try {
      await reject({ data: { id: rejecting, reason, kind } });
      toast.success(kind === "CORRECTION" ? "Correction requested" : "Payment rejected");
      setRejecting(null);
      setReason("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
      qc.invalidateQueries({ queryKey: ["payments"] });
    }
  }
  async function doRetry(id: string) {
    setBusy(id);
    try {
      const r = await retry({ data: { id } });
      toast.success(`Screening: ${r?.screening_status ?? "done"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
      qc.invalidateQueries({ queryKey: ["payments"] });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Payment verification</h1>
        <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm ring-1 ring-border">
          {(["SUBMITTED", "APPROVED", "REJECTED"] as Status[]).map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={cn("rounded-md px-3 py-1.5", status === s ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {s === "SUBMITTED" ? "Pending" : s === "APPROVED" ? "Approved" : "Rejected"}
            </button>
          ))}
        </div>
      </div>
      {q.isLoading ? (
        <Loader2 className="mx-auto mt-16 h-8 w-8 animate-spin text-coral" />
      ) : q.error ? (
        <p className="text-destructive">{(q.error as Error).message}</p>
      ) : q.data!.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground"><Inbox className="mx-auto mb-3 h-8 w-8" />Nothing here.</div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground">
              <tr>{["Reg ID", "Student", "Event", "Team", "Expected", "UTR", "Screening", "Proof", "Submitted", ""].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {q.data!.map((p) => {
                const r = p.registrations as unknown as { ref: string; leader_name: string; team_name: string | null; college: string; mobile: string; amount: number; participant_count: number; events: { name: string } };
                const mismatch = p.amount !== r.amount;
                return (
                  <tr key={p.id} className="border-t border-border align-top">
                    <td className="px-3 py-3 font-mono text-xs">{r.ref}</td>
                    <td className="px-3 py-3"><p className="font-medium">{r.leader_name}</p><p className="text-xs text-muted-foreground">{r.college} · {r.mobile}</p></td>
                    <td className="px-3 py-3">{r.events.name}</td>
                    <td className="px-3 py-3">{r.team_name ?? "—"}{r.participant_count > 1 && <span className="text-xs text-muted-foreground"> ({r.participant_count})</span>}</td>
                    <td className={cn("px-3 py-3 font-semibold", mismatch && "text-destructive")}>{formatINR(r.amount)}</td>
                    <td className="px-3 py-3 font-mono text-xs">{p.utr}{p.duplicate_flag && <p className="mt-1 flex items-center gap-1 text-destructive"><AlertTriangle className="h-3 w-3" />Duplicate</p>}</td>
                    <td className="px-3 py-3 text-xs">
                      {p.screening_status === "SCREENING_PASSED" ? (
                        <span className="font-medium text-success">Screening passed</span>
                      ) : p.screening_status === "REVIEW_REQUIRED" ? (
                        <span className="font-medium text-destructive">Review required</span>
                      ) : (
                        <span className="text-muted-foreground">{p.screening_status === "PROCESSING" ? "Processing…" : "Pending"}</span>
                      )}
                      {p.auto_confirmed && <p className="mt-1 font-medium text-success">Auto-verified</p>}
                      {p.authenticity_score != null && <p className="text-muted-foreground">Genuine: {Math.round(Number(p.authenticity_score) * 100)}%</p>}
                      {p.ocr_txn_id && <p className="mt-1 font-mono text-muted-foreground">OCR: {p.ocr_txn_id}</p>}
                      {p.ocr_amount != null && <p className={cn("font-mono", p.ocr_amount !== r.amount ? "text-destructive" : "text-muted-foreground")}>OCR ₹{p.ocr_amount}</p>}
                      {p.screening_reason && p.screening_status !== "SCREENING_PASSED" && <p className="mt-1 max-w-[220px] text-muted-foreground">{p.screening_reason}</p>}
                    </td>
                    <td className="px-3 py-3">
                      {p.screenshot_url ? (
                        <button onClick={() => setPreview(p.screenshot_url)}><img src={p.screenshot_url} alt="Payment proof" className="h-14 w-10 rounded object-cover ring-1 ring-border" /></button>
                      ) : "—"}
                    </td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{new Date(p.created_at).toLocaleString()}{p.rejection_reason && <p className="mt-1 text-destructive">{p.rejection_reason}</p>}</td>
                    <td className="px-3 py-3">
                      {p.status === "SUBMITTED" && (
                        <div className="flex gap-2">
                          <Button size="sm" variant="success" disabled={busy === p.id} onClick={() => setConfirming(p.id)}>{busy === p.id ? <Loader2 className="animate-spin" /> : <Check />}Confirm payment</Button>
                          <Button size="sm" variant="outline" disabled={busy === p.id} onClick={() => { setKind("CORRECTION"); setRejecting(p.id); }}><Pencil />Request fix</Button>
                          <Button size="sm" variant="outline" disabled={busy === p.id} onClick={() => { setKind("REJECT"); setRejecting(p.id); }}><X />Reject</Button>
                          <Button size="sm" variant="ghost" title="Retry OCR screening" disabled={busy === p.id} onClick={() => doRetry(p.id)}><RefreshCw /></Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Payment screenshot</DialogTitle></DialogHeader>
          {preview && <img src={preview} alt="Payment proof" className="max-h-[75vh] w-full object-contain" />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{kind === "CORRECTION" ? "Request corrected details" : "Reject payment"}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">The student sees this message and can resubmit.</p>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Amount paid is ₹200, expected ₹300" maxLength={300} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="destructive" onClick={doReject} disabled={busy === rejecting}>{kind === "CORRECTION" ? "Send request" : "Reject"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirming} onOpenChange={(o) => !o && setConfirming(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirm payment received</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Screening only checks the screenshot. Confirm only after you see this credit in the receiving bank/UPI account. This issues the ticket.</p>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={bankChecked} onChange={(e) => setBankChecked(e.target.checked)} />
            I checked the receiving account and found this amount with this transaction ID.
          </label>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Seen in SBI statement 24 Oct, 14:02" maxLength={300} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(null)}>Cancel</Button>
            <Button variant="success" onClick={doApprove} disabled={busy === confirming}>Confirm & issue ticket</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
