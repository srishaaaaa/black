"use client";

import React from "react";
import { BRAND_EN, BRAND_LOGO, BRAND_ADDRESS, BRAND_PHONE_DISPLAY, BRAND_EMAIL, DEFAULT_INVOICE_TERMS } from "@/lib/brand";
import { formatINR } from "@/lib/money";
import { getOrderTotals, numberToWords } from "@/lib/orderTotals";
import { buildPaymentRows, paymentModeLabel, upiViaOf } from "@/lib/paymentRows";
import InvoiceTotalsBlock from "./InvoiceTotalsBlock";

/** Invoice logo: the black-on-white print logo (public/logo-print.png), else the shop logo, else the shop name.
 *  Thermal receipts never print a logo. */
const PRINT_LOGO = "/logo-print.png";

function PrintLogo({ className, fallback }: { className: string; fallback: React.ReactNode }) {
  const sources = [PRINT_LOGO, BRAND_LOGO].filter((s, i, a) => s && a.indexOf(s) === i);
  const [idx, setIdx] = React.useState(0);
  const ref = React.useRef<HTMLImageElement>(null);
  // An image that failed before hydration never fires onError, so check it once mounted.
  React.useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setIdx((i) => i + 1);
  }, [idx]);
  if (idx >= sources.length) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={ref} key={sources[idx]} src={sources[idx]} alt={BRAND_EN} className={className} onError={() => setIdx((i) => i + 1)} />
  );
}

export interface PrintableReceiptItem {
  id?: string;
  snapshot_name?: string;
  name?: string;
  item_name?: string;
  snapshot_price?: number | string;
  price?: number | string;
  rate?: number | string;
  quantity: number;
}

export interface PrintableReceiptProps {
  order: {
    id: string;
    customer_name?: string | null;
    customer_phone?: string | null;
    customer_address?: string | null;
    created_at?: string;
    bill_date?: string;
    payment_mode?: string;
    payment_method?: string;
    subtotal?: number;
    discount_amount?: number;
    manual_discount_amount?: number;
    discount_value?: number;
    discount_type?: string;
    coupon_discount_amount?: number;
    is_gst?: boolean;
    gst_rate?: number;
    gst_percentage?: number;
    gst_amount?: number;
    delivery_fee?: number;
    delivery_charge?: number;
    total_amount?: number;
    grand_total?: number;
    cash_received?: number;
    amount_received?: number;
    amount_paid?: number;
    change_returned?: number;
    balance_due?: number;
    status?: string;
    is_credit?: boolean;
    credit_status?: string | null;
    is_advance?: boolean;
    invoice_no?: string;
    invoice_number?: string;
    invoiceNo?: string;
    items?: PrintableReceiptItem[];
  };
  paper?: string;
  size?: string;
}

export default function PrintableReceipt({ order, paper, size }: PrintableReceiptProps) {
  const totals = getOrderTotals(order);
  const isGst = totals.gstAmount > 0;

  const isCredit =
    order.payment_method === "CREDIT" ||
    order.payment_method === "credit" ||
    String(order.payment_mode || "").toUpperCase() === "CREDIT" ||
    Boolean(order.is_credit);

  const isAdvance =
    Boolean(order.is_advance) ||
    String(order.id || "").startsWith("DEP-") ||
    String(order.invoice_no || order.invoice_number || order.invoiceNo || "").startsWith("DEP-");

  // Single derived rule: CREDIT INVOICE until COMPLETED, then TAX INVOICE
  const isSettled =
    String(order.status || "").toUpperCase() === "COMPLETED" ||
    order.credit_status === "paid" ||
    totals.balance === 0;
  const isUnsettledCredit = isCredit && !isSettled;
  const title = isUnsettledCredit
    ? "CREDIT INVOICE"
    : isAdvance && !isSettled
    ? "ADVANCE RECEIPT"
    : isGst
    ? "TAX INVOICE"
    : "INVOICE";

  const formattedDate = order.created_at
    ? new Date(order.created_at).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : order.bill_date ||
      new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

  const displayInvoiceId = order.invoice_no || order.invoice_number || order.invoiceNo || order.id || "";

  const formattedTime = new Date(order.created_at || new Date()).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const combinedMode = paymentModeLabel(order);
  const paymentLabel = isCredit
    ? isSettled
      ? `CREDIT SETTLED · ${combinedMode.replace("CREDIT · PAID BY ", "")}`
      : "CREDIT SALE"
    : isAdvance
      ? isSettled
        ? `ADVANCE SETTLED · ${combinedMode}`
        : `ADVANCE RECEIVED · ${combinedMode}`
      : Number((order as any).advance_paid_earlier) > 0
        ? `PAID BY ${combinedMode}`
      : ["UPI", "GPAY"].includes(String(order.payment_method || "").toUpperCase()) || ["UPI", "GPAY"].includes(String(order.payment_mode || "").toUpperCase())
        ? "PAID BY UPI / GPAY"
        : order.payment_method === "CARD" || order.payment_mode === "CARD"
          ? "PAID BY CARD"
          : order.payment_method === "SPLIT" || order.payment_mode === "SPLIT"
            ? "SPLIT PAYMENT"
            : "PAID BY CASH";

  const receiptItems: PrintableReceiptItem[] =
    Array.isArray(order.items) && order.items.length > 0
      ? (order.items as PrintableReceiptItem[])
      : Array.isArray((order as any).order_items) && (order as any).order_items.length > 0
      ? ((order as any).order_items as PrintableReceiptItem[])
      : [];


  const payRows = buildPaymentRows(order);

  if (paper === "thermal") {
    return (
      <div className={`invoice-sheet bg-white mx-auto text-black font-mono leading-tight ${size === "58" ? "w-[58mm] max-w-[58mm] p-2" : "w-[80mm] max-w-[80mm] p-3"} print:border-none print:shadow-none print:p-2 print:m-0`}>
        <style>{`
          @media print {
            @page {
              size: ${size === "58" ? "58mm auto" : "80mm auto"};
              margin: 0;
            }
            html, body {
              background: #ffffff !important;
              color: #000000 !important;
              padding: 0 !important;
              margin: 0 !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .no-print, .print-hidden, .print\:hidden {
              display: none !important;
            }
            .invoice-sheet {
              border: none !important;
              box-shadow: none !important;
              max-width: ${size === "58" ? "58mm" : "80mm"} !important;
              width: ${size === "58" ? "58mm" : "80mm"} !important;
              padding: 2mm 3mm !important;
              margin: 0 auto !important;
            }
          }
        `}</style>
        {/* Thermal Receipt Layout */}
        {(() => {
          const money = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
          const dash = "border-t border-dashed border-black/70";
          const itemCount = receiptItems.reduce((n, it) => n + Number(it.quantity ?? (it as any).qty ?? 1), 0);
          const when = new Date(order.created_at || new Date());
          const dateLine = `${when.getDate()}/${when.getMonth() + 1}/${when.getFullYear()}, ${when.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase()}`;
          const row = (label: React.ReactNode, value: React.ReactNode, cls = "") => (
            <div className={`flex justify-between gap-2 ${cls}`}>
              <span className="min-w-0 break-words">{label}</span>
              <span className="shrink-0 whitespace-nowrap tabular-nums">{value}</span>
            </div>
          );
          return (
            <div className="text-[11px] leading-snug">
              <div className="text-center pb-2">
                <PrintLogo
                  className="mx-auto mb-1.5 block h-auto max-h-[22mm] w-[78%] object-contain"
                  fallback={<h1 className="text-lg font-bold uppercase tracking-tight">{BRAND_EN}</h1>}
                />
                {BRAND_ADDRESS && <p className="text-[10.5px] font-bold leading-tight">{BRAND_ADDRESS}</p>}
                <p className="text-[10.5px] font-bold leading-tight">
                  {[BRAND_PHONE_DISPLAY && `Ph: ${BRAND_PHONE_DISPLAY}`, BRAND_EMAIL].filter(Boolean).join(" · ")}
                </p>
                {isGst && <p className="text-[10px] font-bold">GSTIN: —</p>}
              </div>

              <div className={`${dash} py-1.5 space-y-0.5`}>
                {row(<span className="font-bold">{displayInvoiceId}</span>, title === "INVOICE" ? "Counter" : title)}
                <p>{dateLine}</p>
                <p>{order.customer_name || "Walk-in customer"}{order.customer_phone ? ` · ${order.customer_phone}` : ""}</p>
              </div>

              <div className={`${dash} py-1.5 space-y-1`}>
                {receiptItems.map((item, i) => {
                  const unitPrice = Number(item.snapshot_price ?? (item as any).price ?? (item as any).rate ?? 0);
                  const qty = Number(item.quantity ?? (item as any).qty ?? 1);
                  const name = item.snapshot_name || (item as any).name || (item as any).product_name || "Item";
                  return (
                    <div key={i}>
                      <p className="break-words">{name}</p>
                      {row(`${qty} × ${money(unitPrice)}`, money(unitPrice * qty))}
                    </div>
                  );
                })}
              </div>

              <div className={`${dash} py-1.5 space-y-0.5`}>
                {row(`Subtotal (${itemCount})`, money(totals.subtotal))}
                {totals.manualDiscount > 0 && row(`Discount${totals.discountType === "PERCENT" && totals.discountValue > 0 ? ` (${totals.discountValue}%)` : ""}`, `-${money(totals.manualDiscount)}`)}
                {totals.couponDiscount > 0 && row(`Coupon${(order as any).coupon_code ? ` ${(order as any).coupon_code}` : ""}`, `-${money(totals.couponDiscount)}`)}
                {totals.discount > 0 && totals.manualDiscount === 0 && totals.couponDiscount === 0 && row("Discount", `-${money(totals.discount)}`)}
                {totals.gstAmount > 0 && (
                  <>
                    {row(`CGST @ ${totals.gstPercent / 2}%`, money(totals.cgst))}
                    {row(`SGST @ ${totals.gstPercent / 2}%`, money(totals.sgst))}
                  </>
                )}
                {totals.deliveryFee > 0 && row("Delivery", money(totals.deliveryFee))}
              </div>

              <div className={`${dash} py-1.5 space-y-0.5`}>
                {row(totals.gstAmount > 0 ? (totals.taxMode === "exclusive" ? "TOTAL (GST added)" : "TOTAL (incl. GST)") : "TOTAL", money(totals.grandTotal), "text-[14px] font-bold")}
                {payRows.map((r, i) => (
                  <div key={i}>{row(r.label, r.value, r.strong ? "font-bold" : "")}</div>
                ))}
                {upiViaOf(order) && <p className="text-[10px]">via {upiViaOf(order)}</p>}
              </div>

              <p className={`${dash} pt-2 text-center`}>thank you — come again</p>
            </div>
          );
        })()}
      </div>
    );
  }

  return (
    <div className="invoice-sheet w-full max-w-[210mm] mx-auto bg-white p-3.5 sm:p-6 md:p-8 font-sans text-black border border-zinc-200 rounded-lg print:border-none print:p-0 print:m-0 print:max-w-none">
      <style>{`
        @media print {
          @page {
            size: ${size === "a5" ? "A5 portrait" : "A4 portrait"};
            margin: 6mm;
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
            width: auto !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print, .print-hidden, .print\:hidden {
            display: none !important;
          }
          .invoice-sheet, .invoice-sheet * {
            box-sizing: border-box !important;
          }
          .invoice-sheet {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 8mm 9mm !important;
            overflow: visible !important;
          }
        }
      `}</style>

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-zinc-200 pb-5">
        <div>
          <PrintLogo
            className="block h-20 w-auto max-w-[240px] object-contain object-left"
            fallback={
              <h1 className="text-xl font-black tracking-tight text-zinc-900 uppercase">
                {BRAND_EN}
              </h1>
            }
          />
          <p className="text-xs text-zinc-600 max-w-sm mt-1 leading-relaxed">
            {BRAND_ADDRESS}
          </p>
          <p className="text-xs text-zinc-600 mt-1 font-medium">
            Phone: +91 {BRAND_PHONE_DISPLAY}
          </p>
          {BRAND_EMAIL && <p className="text-xs text-zinc-600 font-medium">Email: {BRAND_EMAIL}</p>}
          {isGst && (
            <p className="text-xs text-zinc-800 font-semibold mt-1">
              Place of Supply: Tamil Nadu (33)
            </p>
          )}
        </div>
        <div className="sm:text-right shrink-0">
          <span
            className={`inline-block px-3 py-1 text-xs font-black rounded uppercase tracking-wider ${
              isUnsettledCredit
                ? "bg-amber-100 text-amber-900 border border-amber-300"
                : "bg-[#FAF3DC] border border-[#EBCDB6] text-shop"
            }`}
          >
            {title}
          </span>
          <p className="text-xs font-mono font-bold text-zinc-700 mt-2">
            #{displayInvoiceId}
          </p>
          <p className="text-xs text-zinc-500 mt-0.5">{formattedDate}</p>
          <p className="text-xs text-zinc-500 mt-0.5 uppercase">
            Mode: {paymentModeLabel(order)}{upiViaOf(order) ? ` · via ${upiViaOf(order)}` : ""}
          </p>
        </div>
      </div>

      {/* Top Customer Row / Place of Supply */}
      <div className="py-4 border-b border-zinc-200 flex flex-col sm:flex-row justify-between items-start gap-4 text-xs">
        <div>
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            BILLED TO
          </div>
          <div className="text-sm font-semibold text-zinc-900">
            {order.customer_name?.trim() ? order.customer_name : "Counter Customer"}
          </div>
          {order.customer_phone ? (
            <div className="text-xs text-zinc-600 font-mono mt-0.5">
              +91 {order.customer_phone}
            </div>
          ) : (
            <div className="text-xs text-zinc-400 italic mt-0.5">
              Walk-in Counter Sale
            </div>
          )}
          {order.customer_address && (
            <div className="text-xs text-zinc-600 mt-0.5 max-w-[240px]">
              {order.customer_address}
            </div>
          )}
        </div>

        <div className="sm:text-right text-xs">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            PLACE OF SUPPLY
          </div>
          <div className="font-semibold text-slate-900">Tamil Nadu (33)</div>
        </div>
      </div>

      {/* Items Section: Mobile Stacked Layout (<= 640px) & Desktop Table */}
      <div className="py-4">
        {/* Mobile View: Item Name stacked above Qty / Rate / Total with zero horizontal overflow */}
        <div className="sm:hidden print:hidden divide-y divide-zinc-200 border-t border-b border-zinc-200">
          {receiptItems.map((item, index) => {
            const unitPrice = Number(item.snapshot_price ?? (item as any).price ?? (item as any).rate ?? 0);
            const qty = Number(item.quantity ?? (item as any).qty ?? 1);
            const itemTotal = unitPrice * qty;
            const name = item.snapshot_name || (item as any).name || (item as any).product_name || "Item";
            return (
              <div key={index} className="py-2.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-xs text-zinc-900 leading-snug break-words">
                    {index + 1}. {name}
                  </span>
                  <span className="font-mono font-bold text-xs text-zinc-900 tabular-nums whitespace-nowrap">
                    ₹{formatINR(itemTotal)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[11px] text-zinc-600 font-mono">
                  <span>Qty: <strong className="text-zinc-800 font-medium">{qty}</strong></span>
                  <span className="tabular-nums">Rate: ₹{formatINR(unitPrice)}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop / Print Table with fixed layout, right-aligned numbers */}
        <table className="hidden sm:table print:table w-full text-left text-xs border-collapse table-fixed">
          <thead>
            <tr className="border-b border-zinc-200 text-[10px] font-bold text-zinc-500 uppercase tracking-wider bg-gray-50/50">
              <th className="py-2.5 px-2 text-center w-[6%]">#</th>
              <th className="py-2.5 px-2 text-left w-[44%]">Item Description</th>
              <th className="py-2.5 px-2 text-center w-[12%]">Qty</th>
              <th className="py-2.5 px-2 text-right w-[18%]">Rate (₹)</th>
              <th className="py-2.5 px-2 text-right w-[20%]">Total (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {receiptItems.map((item, index) => {
              const unitPrice = Number(item.snapshot_price ?? (item as any).price ?? (item as any).rate ?? 0);
              const qty = Number(item.quantity ?? (item as any).qty ?? 1);
              const itemTotal = unitPrice * qty;
              const name = item.snapshot_name || (item as any).name || (item as any).product_name || "Item";
              return (
                <tr key={index} className="border-b border-zinc-100">
                  <td className="py-2.5 px-2 text-center text-zinc-400 font-mono w-[6%]">
                    {index + 1}
                  </td>
                  <td className="py-2.5 px-2 text-left w-[44%] break-words">
                    <div className="font-medium text-zinc-900">
                      {name}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center text-zinc-800 font-medium w-[12%]">
                    {qty}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap text-zinc-600 w-[18%]">
                    ₹{formatINR(unitPrice)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-zinc-900 w-[20%]">
                    ₹{formatINR(itemTotal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals & Breakdown: Accounting Layout */}
      <div className="border-t border-zinc-200 pt-4 flex flex-col sm:flex-row justify-between items-start gap-6 sm:gap-8 text-xs">
        {/* Left Side: Words Breakdown & Terms */}
        <div className="space-y-3.5 max-w-sm flex-1 w-full min-w-0">
          <div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              AMOUNT IN WORDS
            </div>
            <div className="text-xs font-semibold italic text-slate-900 leading-relaxed break-words">
              {numberToWords(totals.grandTotal)}
            </div>
          </div>

          {/* Payment & Balance lines (credit / advance / normal) */}
          <div className="text-xs space-y-2 pt-2 border-t border-zinc-100">
            {payRows.map((r, i) => (
              <div key={i} className="flex justify-between items-center py-0.5 gap-3">
                <span className="text-slate-600 font-medium min-w-0 break-words whitespace-pre-wrap">{r.label}</span>
                <span
                  className={`font-mono tabular-nums shrink-0 whitespace-nowrap ${r.strong ? "font-bold" : "font-medium"} ${
                    r.tone === "good" ? "text-emerald-600" : r.tone === "bad" ? "text-rose-600" : "text-slate-900"
                  }`}
                >
                  {r.value}
                </span>
              </div>
            ))}
          </div>

          {/* Terms & Notes */}
          <div className="text-[11px] text-slate-500 leading-relaxed pt-2 space-y-0.5 border-t border-zinc-100">
            <p className="font-semibold text-slate-700 mb-0.5">Terms &amp; Notes:</p>
            {DEFAULT_INVOICE_TERMS.map((term, idx) => (
              <p key={idx}>• {term}</p>
            ))}
          </div>
        </div>

        {/* Right Side: Financial Lines & Grand Total Block */}
        <InvoiceTotalsBlock totals={totals} couponCode={(order as any).coupon_code || null} />
      </div>

      {/* Footer */}
      <div className="mt-8 pt-3 border-t border-zinc-300 text-center text-[10px] text-zinc-500">
        © 2026 {BRAND_EN} • Powered by Cenexa Systems
      </div>
    </div>
  );
}

