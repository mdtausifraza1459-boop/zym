import React from 'react';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import type { PaymentRecord, SiteSettings } from '../types';

interface PaymentReceiptModalProps {
  payment: PaymentRecord | null;
  siteSettings: SiteSettings;
  onClose: () => void;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  payment,
  siteSettings,
  onClose,
}) => {
  if (!payment) return null;
  const currency = siteSettings.currencySymbol || '$';
  const netPayable = Math.max(0, payment.amountDue - payment.discountAmount);
  const balance = Math.max(0, netPayable - payment.amountPaid);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#121715] border border-[#222B27] p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4 no-print">
          <h3 className="text-lg font-semibold text-[#F2F5F3]">Official Payment Receipt</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#A1ABA6] hover:text-[#F2F5F3] hover:bg-[#1A221F]"
            aria-label="Close receipt"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-[#080B0A] border border-[#222B27] p-6 space-y-5">
          <div className="flex items-start justify-between border-b border-[#222B27] pb-4">
            <div>
              <div className="font-display text-xl font-bold text-[#39FF14]">
                {siteSettings.logoText || siteSettings.gymName}
              </div>
              <p className="text-xs text-[#A1ABA6] mt-0.5">{siteSettings.address}</p>
              <p className="text-xs text-[#A1ABA6]">{siteSettings.phone}</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-[#A1ABA6] block">Receipt No.</span>
              <span className="font-mono-num text-sm font-semibold text-[#F2F5F3]">{payment.receiptNo}</span>
              <span className="font-mono-num text-xs text-[#A1ABA6] block mt-1">{payment.date}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[#6B7671] block">Billed To</span>
              <span className="text-sm font-semibold text-[#F2F5F3]">{payment.memberName}</span>
              <span className="font-mono-num text-[#A1ABA6] block">{payment.memberId}</span>
            </div>
            <div className="text-right">
              <span className="text-[#6B7671] block">Payment Method</span>
              <span className="text-sm font-medium text-[#F2F5F3]">{payment.paymentMethod}</span>
              <span className="font-mono-num text-[#A1ABA6] block">Ref: {payment.transactionRef}</span>
            </div>
          </div>

          <div className="border-t border-b border-[#222B27] py-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#A1ABA6]">Package ({payment.planName})</span>
              <span className="font-mono-num text-[#F2F5F3]">
                {currency}
                {payment.amountDue.toFixed(2)}
              </span>
            </div>
            {payment.discountAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-[#A1ABA6]">Discount Applied</span>
                <span className="font-mono-num text-[#39FF14]">
                  -{currency}
                  {payment.discountAmount.toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between font-semibold pt-2 border-t border-[#1C2420]">
              <span className="text-[#F2F5F3]">Amount Paid ({payment.paymentType})</span>
              <span className="font-mono-num text-[#39FF14]">
                {currency}
                {payment.amountPaid.toFixed(2)}
              </span>
            </div>
            {balance > 0 && (
              <div className="flex justify-between text-xs">
                <span className="text-amber-400">Balance Due</span>
                <span className="font-mono-num text-amber-400">
                  {currency}
                  {balance.toFixed(2)}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-[#A1ABA6]">
            <span className="inline-flex items-center gap-1.5 text-[#39FF14] font-medium">
              <CheckCircle2 className="w-4 h-4" />
              Status: {payment.status}
            </span>
            <span>Authorized by: {payment.verifiedBy}</span>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-5 no-print">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold hover:bg-[#32e010] transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
};
