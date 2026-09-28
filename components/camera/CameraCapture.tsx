"use client";

import React, { useState, useRef, useEffect } from "react";
import { Camera, RefreshCw, Upload, Check, AlertCircle, Eye } from "lucide-react";
import { uploadFileToIPFS } from "../../lib/ipfs/client";

interface CameraCaptureProps {
  onCaptureCompleted: (ipfsCid: string, previewUrl: string) => void;
  label?: string;
  required?: boolean;
}

export function CameraCapture({
  onCaptureCompleted,
  label = "Proof-of-Condition Photo",
  required = true,
}: CameraCaptureProps) {
  const [streamActive, setStreamActive] = useState<boolean>(false);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [pinnedCid, setPinnedCid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Stop video tracks on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("WebRTC camera stream not supported on this browser.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setStreamActive(true);
      }
    } catch (err: any) {
      console.warn("Direct webcam failed, falling back to standard file/camera input:", err);
      // Fallback: trigger HTML5 input capture
      if (fileInputRef.current) {
        fileInputRef.current.click();
      } else {
        setError("Could not access environment camera. Please use standard file upload.");
      }
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setStreamActive(false);
  };

  const takeSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      async (blob) => {
        if (blob) {
          stopCamera();
          setCapturedBlob(blob);
          const url = URL.createObjectURL(blob);
          setPreviewUrl(url);
          await uploadProof(blob);
        }
      },
      "image/jpeg",
      0.9
    );
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setCapturedBlob(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    await uploadProof(file);
  };

  const uploadProof = async (fileOrBlob: Blob | File) => {
    setIsUploading(true);
    setError(null);
    try {
      const res = await uploadFileToIPFS(fileOrBlob, "proof-of-condition.jpg");
      setPinnedCid(res.cid);
      onCaptureCompleted(res.cid, res.url);
    } catch (err: any) {
      console.error("Failed to pin proof photo to IPFS:", err);
      setError(err.message || "Failed to upload snapshot to IPFS");
    } finally {
      setIsUploading(false);
    }
  };

  const retake = () => {
    setCapturedBlob(null);
    setPreviewUrl(null);
    setPinnedCid(null);
    setError(null);
    stopCamera();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <Camera className="h-4 w-4 text-blue-400" />
          <span>{label}</span>
          {required && <span className="text-rose-400 text-sm">*</span>}
        </label>

        {pinnedCid && (
          <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/60">
            <Check className="h-3 w-3" /> Pinned to IPFS
          </span>
        )}
      </div>

      {/* Hidden standard HTML5 capture input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Live Video Stream */}
      {streamActive && (
        <div className="relative rounded-lg overflow-hidden border border-slate-700 bg-black aspect-video flex items-center justify-center">
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-3">
            <button
              type="button"
              onClick={takeSnapshot}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-full shadow-lg flex items-center gap-2 transition-all transform active:scale-95"
            >
              <Camera className="h-4 w-4" /> Capture Snapshot
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-full transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Preview of Captured Image */}
      {previewUrl && !streamActive && (
        <div className="relative rounded-lg overflow-hidden border border-slate-700 bg-slate-900">
          <img
            src={previewUrl}
            alt="Evidence Condition Preview"
            className="w-full h-64 object-contain bg-slate-950"
          />

          <div className="p-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-mono text-slate-400 block">
                Evidence Proof Hash
              </span>
              <span className="font-mono text-xs text-blue-300 break-all">
                {pinnedCid ? pinnedCid : isUploading ? "Uploading to IPFS..." : "Pending upload"}
              </span>
            </div>

            <button
              type="button"
              onClick={retake}
              className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retake
            </button>
          </div>
        </div>
      )}

      {/* Trigger Buttons when no image captured and stream not active */}
      {!streamActive && !previewUrl && (
        <div className="p-6 border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-xl bg-slate-900/50 flex flex-col items-center justify-center text-center">
          <div className="p-3 rounded-full bg-slate-800/80 text-blue-400 mb-3">
            <Camera className="h-6 w-6" />
          </div>
          <p className="text-xs font-medium text-slate-200 mb-1">
            Capture Real-Time Physical Condition Snapshot
          </p>
          <p className="text-[11px] text-slate-400 mb-4 max-w-sm">
            Forensic protocol mandates an unedited photo showing package seals, serial numbers, and physical state before custody handover.
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={startCamera}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-sm flex items-center gap-2 transition-colors"
            >
              <Camera className="h-4 w-4" /> Open Camera
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg flex items-center gap-2 transition-colors"
            >
              <Upload className="h-4 w-4" /> Select Image File
            </button>
          </div>
        </div>
      )}

      {/* Uploading indicator */}
      {isUploading && (
        <div className="flex items-center gap-2 text-xs text-blue-400 animate-pulse">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          <span>Pinning forensic photo to IPFS content-addressed storage...</span>
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
