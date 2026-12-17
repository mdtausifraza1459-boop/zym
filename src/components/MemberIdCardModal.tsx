import React from 'react';
import { Download, Printer, X, ShieldCheck } from 'lucide-react';
import type { MemberRecord, SiteSettings } from '../types';

interface MemberIdCardModalProps {
  member: MemberRecord | null;
  siteSettings: SiteSettings;
  onClose: () => void;
}

export const MemberIdCardModal: React.FC<MemberIdCardModalProps> = ({
  member,
  siteSettings,
  onClose,
}) => {
  if (!member) return null;

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 560;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#080B0A';
    ctx.fillRect(0, 0, 960, 560);

    // Card inner panel
    ctx.fillStyle = '#121715';
    ctx.strokeStyle = '#222B27';
    ctx.lineWidth = 3;
    ctx.fillRect(28, 28, 904, 504);
    ctx.strokeRect(28, 28, 904, 504);

    // Neon top accent line
    ctx.fillStyle = '#39FF14';
    ctx.fillRect(28, 28, 904, 8);

    // Brand Header
    ctx.fillStyle = '#39FF14';
    ctx.font = '700 32px sans-serif';
    ctx.fillText(siteSettings.logoText || siteSettings.gymName.toUpperCase(), 64, 96);

    ctx.fillStyle = '#A1ABA6';
    ctx.font = '500 18px sans-serif';
    ctx.fillText('OFFICIAL MEMBER CREDENTIAL', 64, 128);

    // Member ID right aligned
    ctx.fillStyle = '#F2F5F3';
    ctx.font = '700 24px monospace';
    ctx.fillText(member.memberId, 660, 96);

    // Avatar box
    ctx.fillStyle = '#080B0A';
    ctx.strokeStyle = '#39FF14';
    ctx.lineWidth = 2;
    ctx.fillRect(64, 168, 170, 210);
    ctx.strokeRect(64, 168, 170, 210);

    ctx.fillStyle = '#39FF14';
    ctx.font = '700 58px sans-serif';
    const initials = member.fullName
      .split(' ')
      .map((s) => s[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
    ctx.fillText(initials || 'VX', 112, 290);

    // Details
    ctx.fillStyle = '#F2F5F3';
    ctx.font = '700 36px sans-serif';
    ctx.fillText(member.fullName, 270, 210);

    ctx.fillStyle = '#A1ABA6';
    ctx.font = '500 20px sans-serif';
    ctx.fillText(`Plan: ${member.planName}`, 270, 258);
    ctx.fillText(`Coach: ${member.assignedTrainerName || 'Club Floor'}`, 270, 294);
    ctx.fillText(`Valid: ${member.startDate}  to  ${member.expiryDate}`, 270, 330);
    ctx.fillText(`Phone: ${member.phone}`, 270, 366);

    ctx.fillStyle = '#39FF14';
    ctx.font = '700 20px monospace';
    ctx.fillText(`STATUS: ${member.status.toUpperCase()}`, 270, 412);

    // Footer bar
    ctx.fillStyle = '#6B7671';
    ctx.font = '400 16px sans-serif';
    ctx.fillText(`${siteSettings.address} · ${siteSettings.phone}`, 64, 492);

    const drawAndSave = () => {
      const link = document.createElement('a');
      link.download = `${member.memberId}-ID-Card.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };

    if (member.photoUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.drawImage(img, 64, 168, 170, 210);
        drawAndSave();
      };
      img.onerror = drawAndSave;
      img.src = member.photoUrl;
    } else {
      drawAndSave();
    }
  };

  const initials = member.fullName
    .split(' ')
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl bg-[#121715] border border-[#222B27] p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5 no-print">
          <div>
            <h3 className="text-lg font-semibold text-[#F2F5F3]">Digital Member ID Card</h3>
            <p className="text-xs text-[#A1ABA6]">Downloadable PNG credential or printable pass</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#A1ABA6] hover:text-[#F2F5F3] hover:bg-[#1A221F] transition-colors"
            aria-label="Close ID card"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual ID Card */}
        <div className="rounded-xl bg-[#080B0A] border border-[#222B27] overflow-hidden">
          <div className="h-1.5 bg-[#39FF14]" />
          <div className="p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#222B27] pb-4">
              <div>
                <div className="font-display text-2xl font-bold tracking-tight text-[#39FF14]">
                  {siteSettings.logoText || siteSettings.gymName}
                </div>
                <p className="text-xs text-[#A1ABA6] mt-0.5">Official Member Access Credential</p>
              </div>
              <div className="text-right">
                <span className="text-xs text-[#A1ABA6] block">Member ID</span>
                <span className="font-mono-num text-sm font-semibold text-[#F2F5F3]">{member.memberId}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-5 py-5">
              <div className="w-28 h-32 rounded-lg bg-[#121715] border border-[#2A3530] overflow-hidden shrink-0 flex items-center justify-center">
                {member.photoUrl ? (
                  <img
                    src={member.photoUrl}
                    alt={member.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-display text-3xl font-bold text-[#39FF14]">{initials}</span>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <h4 className="text-xl font-bold text-[#F2F5F3] truncate">{member.fullName}</h4>
                  <p className="text-xs text-[#A1ABA6]">
                    {member.planName} · {member.status}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs pt-1">
                  <div>
                    <span className="text-[#6B7671] block">Assigned Coach</span>
                    <span className="text-[#F2F5F3] font-medium">{member.assignedTrainerName || 'Club Floor'}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7671] block">Valid Through</span>
                    <span className="font-mono-num text-[#39FF14] font-medium">{member.expiryDate}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7671] block">Joined</span>
                    <span className="font-mono-num text-[#F2F5F3]">{member.joiningDate}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7671] block">Contact</span>
                    <span className="font-mono-num text-[#F2F5F3]">{member.phone}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#222B27] text-[11px] text-[#A1ABA6]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#39FF14]" />
                Verified Floor Access Pass
              </span>
              <span>{siteSettings.phone}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 mt-5 no-print">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#2A3530] text-sm font-medium text-[#F2F5F3] hover:border-[#39FF14] transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print Card
          </button>
          <button
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#39FF14] text-[#080B0A] text-sm font-semibold hover:bg-[#32e010] transition-colors"
          >
            <Download className="w-4 h-4" />
            Download PNG
          </button>
        </div>
      </div>
    </div>
  );
};
