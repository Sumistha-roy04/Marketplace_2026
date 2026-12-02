// "Snap a photo, get a listing": sends one photo to the AI and hands back a draft
// (title, description, category, condition, features and a fair price range).
import { useEffect, useRef, useState } from "react";
import { Sparkles, ImagePlus, Loader2, X } from "lucide-react";
import { aiAPI } from "../services/api.js";
import { imageToDataUrl } from "../utility/imageToDataUrl.js";

export default function AIListingAssistant({ onDraft, isDarkMode = false }) {
  const [enabled, setEnabled] = useState(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    let active = true;
    aiAPI
      .getStatus()
      .then((res) => active && setEnabled(Boolean(res.data.enabled)))
      .catch(() => active && setEnabled(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  // Hide the card entirely when the server has no AI key
  if (!enabled) return null;

  const pick = (e) => {
    const chosen = e.target.files?.[0];
    if (!chosen) return;
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
    setError("");
  };

  const clear = () => {
    setFile(null);
    setPreview("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const generate = async () => {
    if (!file || loading) return;
    setLoading(true);
    setError("");
    try {
      const image = await imageToDataUrl(file);
      const res = await aiAPI.draftListing(image, note.trim());
      onDraft(res.data.draft, file);
    } catch (err) {
      if (err.response?.status === 401) setError("Please log in to use the AI assistant.");
      else setError(err.response?.data?.message || "Couldn't reach the AI. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const box = isDarkMode ? "border-brand-500/30 bg-brand-500/10" : "border-brand-200 bg-gradient-to-br from-brand-50 to-violet-50";
  const muted = isDarkMode ? "text-slate-400" : "text-slate-500";

  return (
    <div className={`mb-8 rounded-xl border p-5 ${box}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
          <Sparkles size={18} />
        </span>
        <div>
          <p className="font-semibold">List faster with AI</p>
          <p className={`text-sm ${muted}`}>Add one photo and we'll draft the title, description, category and a fair price. You can edit everything after.</p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        {preview ? (
          <div className="relative h-24 w-24 shrink-0">
            <img src={preview} alt="Selected item" className="h-24 w-24 rounded-lg object-cover" />
            <button type="button" onClick={clear} aria-label="Remove photo" className="absolute -right-2 -top-2 rounded-full bg-slate-900 p-1 text-white">
              <X size={12} />
            </button>
          </div>
        ) : (
          <label className={`flex h-24 w-24 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-xs ${isDarkMode ? "border-slate-600 text-slate-400" : "border-brand-300 text-brand-700"} hover:border-brand-500`}>
            <ImagePlus size={20} />
            <span className="mt-1">Add photo</span>
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} aria-label="Photo for AI assistant" />
          </label>
        )}
        <div className="flex flex-1 flex-col gap-2">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Optional: anything the photo can't show (e.g. bought in 2023, bill and box included)"
            aria-label="Note for AI"
            className={`w-full resize-none rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500/40 ${isDarkMode ? "border-slate-700 bg-slate-800 text-slate-100" : "border-slate-200 bg-white"}`}
          />
          <button
            type="button"
            onClick={generate}
            disabled={!file || loading}
            className="flex items-center justify-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {loading ? "Reading your photo…" : "Generate listing"}
          </button>
        </div>
      </div>
      {error && <p className="mt-3 text-sm text-red-600" role="alert">{error}</p>}
    </div>
  );
}
