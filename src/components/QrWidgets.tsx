import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { Camera, Check, Copy, QrCode, Upload, X } from 'lucide-react';
import { DEMO_PERSONAS } from '../services/localDb';

interface QrCodeDisplayProps {
  value: string;
  size?: number;
  label?: string;
}

export const QrCodeDisplay: React.FC<QrCodeDisplayProps> = ({ value, size = 200, label }) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: {
        dark: '#070D19',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-2xl bg-white p-3 shadow-lg">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={label || 'DisasterLink QR Code'}
            width={size}
            height={size}
            className="block rounded-lg"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="flex items-center justify-center rounded-lg bg-slate-100 text-slate-500"
          >
            <QrCode className="h-10 w-10" />
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700/80 bg-[#0E1729] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? 'QR Payload Copied' : 'Copy Signed QR Payload'}
      </button>
    </div>
  );
};

export interface ParsedPaymentQr {
  receiverId: string;
  receiverName: string;
  amount?: number;
  note?: string;
  nonce?: string;
}

export function parsePaymentQrString(raw: string): ParsedPaymentQr | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.userId === 'string' && parsed.userId.trim()) {
      return {
        receiverId: parsed.userId,
        receiverName: typeof parsed.name === 'string' ? parsed.name : parsed.userId,
        amount: typeof parsed.amount === 'number' ? parsed.amount : undefined,
        note: typeof parsed.note === 'string' ? parsed.note : undefined,
        nonce: typeof parsed.nonce === 'string' ? parsed.nonce : undefined,
      };
    }
  } catch {
    // Allow plain user ID string
    if (raw.trim().startsWith('DL-')) {
      return {
        receiverId: raw.trim(),
        receiverName: raw.trim(),
      };
    }
  }
  return null;
}

interface QrScannerModalProps {
  open: boolean;
  currentUserId: string;
  onClose: () => void;
  onDecoded: (payload: ParsedPaymentQr, sourceLabel: string) => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  open,
  currentUserId,
  onClose,
  onDecoded,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualText, setManualText] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCameraError(null);
      setParseError(null);
    }
    return () => stopCamera();
  }, [open]);

  useEffect(() => {
    if (!cameraActive || !open) return;
    let rafId = 0;

    const scanFrame = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          if (code?.data) {
            const parsed = parsePaymentQrString(code.data);
            if (parsed) {
              stopCamera();
              onDecoded(parsed, 'Live Camera QR Scan');
              onClose();
              return;
            }
          }
        }
      }
      rafId = requestAnimationFrame(scanFrame);
    };

    rafId = requestAnimationFrame(scanFrame);
    return () => cancelAnimationFrame(rafId);
  }, [cameraActive, open, onDecoded, onClose]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API unavailable in this browser context. Use image upload or demo QR scan below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError('Camera permission denied or no camera detected. Use QR image upload or Hackathon simulated scan.');
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setParseError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code?.data) {
          const parsed = parsePaymentQrString(code.data);
          if (parsed) {
            onDecoded(parsed, 'Uploaded QR Image');
            onClose();
            return;
          }
        }
        setParseError('Could not decode a valid DisasterLink QR code from that image.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setParseError(null);
    const parsed = parsePaymentQrString(manualText);
    if (!parsed) {
      setParseError('Enter a valid DisasterLink QR JSON payload or user ID (e.g. DL-5502-MEERA).');
      return;
    }
    onDecoded(parsed, 'Manual QR Payload');
    onClose();
  };

  if (!open) return null;

  const otherPersonas = DEMO_PERSONAS.filter((p) => p.id !== currentUserId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Scan DisasterLink Payment QR"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-700/60 bg-[#0E1729] p-5 text-slate-100 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-white">Scan Payment QR Code</h3>
            <p className="text-xs text-slate-400">
              Use live camera, upload a QR image, or run a simulated demo scan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-[#152238] text-slate-300 hover:text-white"
            aria-label="Close QR scanner"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Camera preview or start */}
          <div className="overflow-hidden rounded-xl border border-slate-700/70 bg-[#070D19] p-3">
            {cameraActive ? (
              <div className="relative">
                <video ref={videoRef} className="h-56 w-full rounded-lg object-cover" muted playsInline />
                <canvas ref={canvasRef} className="hidden" />
                <button
                  type="button"
                  onClick={stopCamera}
                  className="mt-3 w-full min-h-[44px] rounded-xl bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Stop Camera
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <Camera className="h-8 w-8 text-[#FF5A1F]" />
                <p className="text-xs text-slate-300">
                  Hardware camera permission is requested only when you tap Scan with Camera.
                </p>
                <div className="flex w-full flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#FF6E38]"
                  >
                    <Camera className="h-4 w-4" />
                    Scan with Camera
                  </button>
                  <label className="flex flex-1 min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-600 bg-[#152238] px-4 py-2 text-sm font-medium text-slate-100 hover:border-slate-500">
                    <Upload className="h-4 w-4" />
                    Upload QR Image
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
              </div>
            )}
            {cameraError && <p className="mt-2 text-xs text-amber-300">{cameraError}</p>}
          </div>

          {/* Hackathon Demo Simulated QR Scan */}
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-300">
                Simulated QR Scan (Hackathon Demo Mode)
              </span>
              <span className="text-[11px] text-slate-400">No camera needed</span>
            </div>
            <div className="grid gap-2">
              {otherPersonas.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onDecoded(
                      {
                        receiverId: p.id,
                        receiverName: p.name,
                        amount: 250,
                        note: 'Emergency medical & water supplies',
                      },
                      'Simulated Demo QR Scan',
                    );
                    onClose();
                  }}
                  className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-700/80 bg-[#152238] px-3 py-2 text-left text-xs transition-colors hover:border-[#FF5A1F]"
                >
                  <div>
                    <div className="font-semibold text-white">{p.name}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {p.id} · Suggested ₹250 credits
                    </div>
                  </div>
                  <span className="font-semibold text-[#FF5A1F]">Simulate Scan</span>
                </button>
              ))}
            </div>
          </div>

          {/* Manual payload paste */}
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">
              Or paste QR payload / recipient ID
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="DL-5502-MEERA or JSON payload"
                className="min-h-[44px] flex-1 rounded-xl border border-slate-700 bg-[#070D19] px-3 text-sm text-white placeholder-slate-500 focus:border-[#FF5A1F] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
              >
                Decode
              </button>
            </div>
            {parseError && <p className="text-xs text-rose-400">{parseError}</p>}
          </form>
        </div>
      </div>
    </div>
  );
};
