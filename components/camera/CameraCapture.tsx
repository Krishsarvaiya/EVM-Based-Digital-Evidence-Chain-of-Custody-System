"use client";

import React, { useState, useRef, useEffect } from "react";
import { uploadFileToIPFS } from "../../lib/ipfs/client";

interface CameraCaptureProps {
  onCaptureCompleted: (ipfsCid: string, previewUrl: string) => void;
  label?: string;
  required?: boolean;
}

function CameraOutlineSvg() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 8h4l2-3h6l2 3h4v12H3z M15.5 13.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0" />
    </svg>
  );
}

export function CameraCapture({
  onCaptureCompleted,
  label = "Condition photograph, today",
}: CameraCaptureProps) {
  const [streamActive, setStreamActive] = useState<boolean>(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [pinnedCid, setPinnedCid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setStreamActive(false);
  };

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
    } catch {
      if (fileInputRef.current) {
        fileInputRef.current.click();
      } else {
        setError("Could not access camera. Please select an image file.");
      }
    }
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
          const url = URL.createObjectURL(blob);
          setPreviewUrl(url);
          setFileName("camera-condition-snapshot.jpg");
          await uploadProof(blob);
        }
      },
      "image/jpeg",
      0.9
    );
  };

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setFileName(file.name);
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
    setPreviewUrl(null);
    setFileName("");
    setPinnedCid(null);
    setError(null);
    stopCamera();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "6px",
          gap: "8px",
        }}
      >
        <b>{label}</b>
        {pinnedCid && <span className="p g">Pinned to IPFS</span>}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {streamActive ? (
        <div
          style={{
            border: "1px solid #d8e2df",
            borderRadius: "4px",
            overflow: "hidden",
            background: "#000",
          }}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ width: "100%", maxHeight: "240px", objectFit: "cover" }}
          />
          <div
            style={{
              display: "flex",
              gap: "8px",
              padding: "10px",
              background: "#f5f8f6",
              borderTop: "1px solid #d8e2df",
            }}
          >
            <button type="button" onClick={takeSnapshot} className="btn">
              Capture snapshot
            </button>
            <button type="button" onClick={stopCamera} className="bt2">
              Cancel
            </button>
          </div>
        </div>
      ) : previewUrl ? (
        <div>
          <div className="ph">
            <img
              src={previewUrl}
              alt="Condition photograph preview"
              style={{
                maxWidth: "100%",
                maxHeight: "220px",
                objectFit: "contain",
                borderRadius: "4px",
              }}
            />
            <span className="mono" style={{ fontSize: "12px", wordBreak: "break-all" }}>
              {fileName}
              {pinnedCid
                ? ` · ${pinnedCid}`
                : isUploading
                ? " · Uploading to IPFS…"
                : ""}
            </span>
          </div>
          <p style={{ margin: "8px 0 0", display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="bt2"
            >
              Replace photograph
            </button>
            <button type="button" onClick={retake} className="bt2">
              Clear
            </button>
          </p>
        </div>
      ) : (
        <div>
          <div className="ph">
            <CameraOutlineSvg />
            <span>
              Add an unedited condition photograph showing seals and packaging.
            </span>
          </div>
          <p style={{ margin: "8px 0 0", display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="bt2"
            >
              Select photograph
            </button>
            <button type="button" onClick={startCamera} className="bt2">
              Open camera
            </button>
          </p>
        </div>
      )}

      {isUploading && (
        <p style={{ margin: "8px 0 0", fontSize: "13px", color: "#526763" }}>
          Pinning condition photograph to IPFS…
        </p>
      )}

      {error && (
        <div className="note note-err" style={{ marginTop: "8px" }}>
          {error}
        </div>
      )}
    </div>
  );
}
