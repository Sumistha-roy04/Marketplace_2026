import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header.jsx";
import { useAuth } from "../../contexts/useAuth.jsx";
import { productAPI } from "../../services/api.js";
import AIListingAssistant from "../../components/AIListingAssistant.jsx";
import { isDarkModeEnabled, setDarkMode as setGlobalDarkMode } from "../../utility/theme.js";

const steps = ["Category", "Details", "Photos"];

const CATEGORIES = ["Vehicles", "Property", "Electronics", "Furniture", "Books", "Jobs", "Fashion", "Hobbies", "Other"];

const CATEGORY_SPECS = {
  Vehicles:    [{ label: "Make/Model", key: "spec1" }, { label: "Year", key: "spec2" }, { label: "Mileage", key: "spec3" }, { label: "Condition", key: "spec4" }],
  Property:    [{ label: "Type", key: "spec1" }, { label: "Area (sq ft)", key: "spec2" }, { label: "Bedrooms", key: "spec3" }, { label: "Condition", key: "spec4" }],
  Electronics: [{ label: "Display", key: "spec1" }, { label: "Storage", key: "spec2" }, { label: "RAM", key: "spec3" }, { label: "Condition", key: "spec4" }],
  Furniture:   [{ label: "Material", key: "spec1" }, { label: "Dimensions", key: "spec2" }, { label: "Color", key: "spec3" }, { label: "Condition", key: "spec4" }],
  Books:       [{ label: "Author", key: "spec1" }, { label: "Publisher", key: "spec2" }, { label: "Edition", key: "spec3" }, { label: "Condition", key: "spec4" }],
  Jobs:        [{ label: "Job Type", key: "spec1" }, { label: "Experience", key: "spec2" }, { label: "Location", key: "spec3" }, { label: "Industry", key: "spec4" }],
  Fashion:     [{ label: "Brand", key: "spec1" }, { label: "Size", key: "spec2" }, { label: "Color", key: "spec3" }, { label: "Condition", key: "spec4" }],
};

function StarRating({ rating = 4.5 }) {
  // Render component UI
  return (
    <span className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <svg key={s} className={`w-3.5 h-3.5 ${s <= Math.floor(rating) ? "text-brand-500" : s - 0.5 <= rating ? "text-brand-400" : "text-slate-300"}`} fill="currentColor" viewBox="0 0 20 20">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </span>
  );
}

function ProductPreview({ category, title, price, description, photos, specs, features, location }) {
  const displayTitle = title || "Your Ad Title";
  const displayPrice = price ? `₹${Number(price).toLocaleString("en-IN")}` : "₹0";
  const displayDesc = description || "Your item description will appear here. Add details about the condition, features, and anything else buyers should know.";
  const displayLocation = location || "Your City";

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden text-slate-900 text-sm">
      {/* Top section */}
      <div className="flex gap-4 p-4 border-b border-slate-100">
        <div className="w-36 h-28 rounded-lg overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
          {photos.length > 0 ? (
            <img src={photos[0]} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-300 text-xs text-center px-2">
              <span>Photo preview</span>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-base leading-tight line-clamp-2 text-slate-900">{displayTitle}</h2>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold text-brand-700">{displayPrice}</span>
            {price && <span className="text-xs text-slate-400 line-through">₹{Math.round(Number(price) * 1.11).toLocaleString("en-IN")}</span>}
            {price && <span className="text-xs bg-green-100 text-green-700 font-semibold px-1.5 py-0.5 rounded">10% off</span>}
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <StarRating rating={4.5} />
            <span className="text-xs text-slate-500">128 ratings</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">{displayLocation} • Listed just now</p>

          <div className="mt-3 border border-slate-100 rounded-lg p-2.5 bg-slate-50">
            <p className="text-xs text-slate-500 uppercase tracking-wide font-medium mb-1">Delivery Options</p>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium">Standard Delivery</p>
              <span className="text-xs text-brand-600 font-semibold">Free</span>
            </div>
            <p className="text-xs text-slate-400">3–5 business days</p>
          </div>

          <div className="flex gap-2 mt-3">
            {["Free Delivery", "Easy Returns", "Secure"].map((f) => (
              <div key={f} className="flex-1 text-center border border-slate-200 rounded-md py-1 px-1 text-xs text-slate-500">{f}</div>
            ))}
          </div>

          <div className="flex gap-2 mt-2.5">
            <button className="flex-1 border border-brand-600 text-brand-600 rounded-md py-1.5 text-xs font-medium">Add to Cart</button>
            <button className="flex-1 bg-brand-600 text-white rounded-md py-1.5 text-xs font-medium">Buy Now</button>
          </div>
        </div>
      </div>

      {/* Body grid */}
      <div className="grid grid-cols-2 gap-0 divide-x divide-y divide-slate-100">
        {/* Key Features */}
        <div className="p-4">
          <h3 className="font-semibold text-sm mb-2">Key Features</h3>
          <ul className="space-y-1">
            {features.filter(Boolean).length > 0
              ? features.filter(Boolean).map((f, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-slate-700">
                    <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-brand-500 flex-shrink-0" />
                    {f}
                  </li>
                ))
              : ["Feature 1", "Feature 2", "Feature 3"].map((f, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-slate-300">
                    <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-slate-200 flex-shrink-0" />
                    {f}
                  </li>
                ))}
          </ul>
        </div>

        {/* Delivery Options */}
        <div className="p-4">
          <h3 className="font-semibold text-sm mb-2">Delivery Options</h3>
          <div className="space-y-2">
            {["Standard (3–5 days)", "Pickup from seller"].map((opt) => (
              <div key={opt} className="border border-slate-100 rounded-md p-2 bg-slate-50">
                <p className="text-xs font-medium text-slate-700">{opt.split("(")[0]}</p>
                {opt.includes("(") && <p className="text-xs text-slate-400">{opt.match(/\((.+)\)/)?.[1]}</p>}
                <p className="text-xs text-brand-600 font-semibold">Free</p>
              </div>
            ))}
          </div>
        </div>

        {/* Specifications */}
        <div className="p-4">
          <h3 className="font-semibold text-sm mb-2">Specifications</h3>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            {(CATEGORY_SPECS[category] || CATEGORY_SPECS.Electronics).map(({ label, key }) => (
              <div key={key} className="bg-slate-50 rounded p-1.5">
                <p className="text-xs text-slate-400">{label}</p>
                <p className="text-xs font-medium text-slate-800 mt-0.5">{specs[key] || <span className="text-slate-300">—</span>}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Reviews */}
        <div className="p-4">
          <h3 className="font-semibold text-sm mb-2">Reviews</h3>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-2xl font-bold text-slate-900">4.5</span>
            <div>
              <StarRating rating={4.5} />
              <p className="text-xs text-slate-400 mt-0.5">128 ratings</p>
            </div>
          </div>
          <div className="bg-slate-50 rounded-md p-2 border border-slate-100">
            <StarRating rating={5} />
            <p className="text-xs font-semibold text-slate-700 mt-1">Great item!</p>
            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">The low-light performance and image tuning feel genuinely...</p>
          </div>
        </div>
      </div>

      {/* Description */}
      <div className="p-4 border-t border-slate-100">
        <h3 className="font-semibold text-sm mb-1">Description</h3>
        <p className="text-xs text-slate-600 leading-relaxed">{displayDesc}</p>
      </div>

      {/* Extra photos */}
      {photos.length > 1 && (
        <div className="px-4 pb-4 flex gap-2 flex-wrap">
          {photos.slice(1).map((url, i) => (
            <img key={i} src={url} alt="" className="w-16 h-14 object-cover rounded-md border border-slate-200" />
          ))}
        </div>
      )}
    </div>
  );
}

export default function PostAd() {
  const navigate = useNavigate();
  // Pull authentication context
  const { isAuthenticated } = useAuth();
  const [step, setStep] = useState(1);
  const [isDarkMode, setIsDarkMode] = useState(() => isDarkModeEnabled());

  const [category, setCategory] = useState("Electronics");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [photos, setPhotos] = useState([]);
  const [imageFiles, setImageFiles] = useState([]);
  const [features, setFeatures] = useState(["", "", "", "", "", ""]);
  const [specs, setSpecs] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [aiPrice, setAiPrice] = useState(null);

  // Setup component side effects
  useEffect(() => {
    const onThemeChange = (event) => setIsDarkMode(Boolean(event.detail?.darkMode));
    window.addEventListener("themechange", onThemeChange);
    return () => window.removeEventListener("themechange", onThemeChange);
  }, []);

  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files).slice(0, 10);
    setImageFiles(files);
    // Create lightweight preview URLs for the UI
    const urls = files.map(file => URL.createObjectURL(file));
    setPhotos(urls);
  };

  // Fill the form from the AI draft; the seller reviews and edits before posting
  const applyAIDraft = (draft, file) => {
    setCategory(draft.category);
    setTitle(draft.title);
    setDescription(draft.description);
    setPrice(String(draft.suggestedPrice || ""));
    setFeatures([...draft.keyFeatures, "", "", "", "", "", ""].slice(0, 6));
    setSpecs(draft.category === "Jobs" ? {} : { spec4: draft.condition });
    setAiPrice({ min: draft.priceMin, max: draft.priceMax, reason: draft.priceReasoning, confidence: draft.confidence });
    if (imageFiles.length === 0) {
      setImageFiles([file]);
      setPhotos([URL.createObjectURL(file)]);
    }
    setStep(2);
  };

  const handleFeatureChange = (i, val) => {
    const next = [...features];
    next[i] = val;
    setFeatures(next);
  };

  const handleSpecChange = (key, val) => {
    setSpecs((prev) => ({ ...prev, [key]: val }));
  };

  // Process form submission
  const handleSubmit = async () => {
    if (!title.trim() || !price) {
      alert("Please fill in the title and price.");
      return;
    }

    if (!isAuthenticated) {
      setError("Please log in before posting an ad.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("category", category);
      formData.append("title", title.trim());
      formData.append("price", Number(price));
      formData.append("originalPrice", Number(price));
      formData.append("description", description.trim());
      formData.append("location", location.trim() || "Your City");
      formData.append("condition", specs.spec4 || "Good");
      formData.append("stock", "1");
      
      const activeFeatures = features.filter(Boolean);
      formData.append("tags", JSON.stringify(activeFeatures));
      formData.append("features", JSON.stringify(activeFeatures));
      formData.append("specifications", JSON.stringify(specs));
      
      imageFiles.forEach(file => {
        formData.append("photos", file);
      });

      await productAPI.createProduct(formData);

      alert("Ad posted successfully!");
      navigate("/my-ads");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to post ad to backend.");
    } finally {
      setLoading(false);
    }
  };

  const toggleDarkMode = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    setGlobalDarkMode(next);
  };

  const inputCls = `border rounded-md px-4 py-2 text-sm w-full outline-none focus:ring-2 focus:ring-brand-500/40 transition ${
    isDarkMode
      ? "bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
  }`;

  const labelCls = `block text-xs font-medium mb-1 ${isDarkMode ? "text-slate-300" : "text-slate-600"}`;

  return (
    <div className={`${isDarkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"} min-h-screen transition-colors duration-300`}>
      <Header activePage="post-ad" />

      <div className="py-10 px-4">
        <div className="max-w-7xl mx-auto">

          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-2xl font-semibold">Post an Ad</h1>
              <p className={`text-sm mt-0.5 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>Fill out the form, or let AI draft it from a photo. Your listing preview updates on the right.</p>
            </div>
            <button
              type="button"
              onClick={toggleDarkMode}
              className={`px-3 py-1.5 rounded-md border text-xs font-medium hover:opacity-90 transition ${
                isDarkMode ? "bg-slate-800 text-slate-200 border-slate-700" : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              {isDarkMode ? "☀ Light Mode" : "🌙 Dark Mode"}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

            {/* ── FORM PANEL ── */}
            <div className={`rounded-xl p-8 transition-colors duration-300 ${isDarkMode ? "bg-slate-900 border border-slate-800 shadow-slate-950/60" : "bg-white shadow"}`}>

              {error && (
                <div className="mb-4 p-4 bg-red-50 border-l-4 border-red-500 rounded-md flex items-start gap-3">
                  <div className="text-red-600 text-xl leading-none mt-0.5">⚠</div>
                  <div>
                    <p className="text-sm font-semibold text-red-800">Error</p>
                    <p className="text-sm text-red-700 mt-1">{error}</p>
                  </div>
                </div>
              )}

              {/* Step indicator */}
              <div className="relative flex items-center justify-between mb-10">
                <div className={`absolute top-1/2 left-0 w-full h-0.5 -translate-y-1/2 ${isDarkMode ? "bg-slate-700" : "bg-slate-200"}`} />
                <div
                  className="absolute top-1/2 left-0 h-0.5 bg-brand-600 -translate-y-1/2 transition-all duration-500"
                  style={{ width: `${((step - 1) / (steps.length - 1)) * 100}%` }}
                />
                {steps.map((label, index) => (
                  <div key={index} className="relative z-10 flex flex-col items-center">
                    <div className={`w-8 h-8 flex items-center justify-center rounded-full text-sm font-bold transition ${
                      step >= index + 1 ? "bg-brand-600 text-white" : isDarkMode ? "bg-slate-700 text-slate-300" : "bg-slate-200 text-slate-600"
                    }`}>
                      {index + 1}
                    </div>
                    <span className={`mt-2 text-xs ${step >= index + 1 ? "text-brand-500 font-medium" : isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                      {label}
                    </span>
                  </div>
                ))}
              </div>

              {/* Step 1 — Category */}
              {step === 1 && (
                <section className="space-y-5">
                  <AIListingAssistant onDraft={applyAIDraft} isDarkMode={isDarkMode} />
                  <div>
                    <label className={labelCls}>Category</label>
                    <select
                      value={category}
                      onChange={(e) => { setCategory(e.target.value); setSpecs({}); }}
                      className={inputCls}
                    >
                      {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className={labelCls}>Location / City</label>
                    <input
                      type="text"
                      placeholder="e.g. Mumbai, Delhi, Bangalore"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </section>
              )}

              {/* Step 2 — Details */}
              {step === 2 && (
                <section className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className={labelCls}>Ad Title</label>
                      <input type="text" placeholder="e.g. iPhone 14 Pro Max – 256GB Space Black" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Price (₹)</label>
                      <input type="number" placeholder="74617" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
                      {aiPrice && (
                        <p className="mt-1.5 text-xs text-brand-600" title={aiPrice.reason}>
                          ✦ AI estimate: ₹{aiPrice.min.toLocaleString("en-IN")} – ₹{aiPrice.max.toLocaleString("en-IN")}
                          {aiPrice.confidence === "low" && " (rough guess, check similar ads)"}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className={labelCls}>Location (optional override)</label>
                      <input type="text" placeholder="City, State" value={location} onChange={(e) => setLocation(e.target.value)} className={inputCls} />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Description</label>
                    <textarea
                      placeholder="Describe your item in detail..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className={`${inputCls} h-24 resize-none`}
                    />
                  </div>

                  {/* Key Features */}
                  <div>
                    <label className={labelCls}>Key Features (up to 6)</label>
                    <div className="space-y-2">
                      {features.map((f, i) => (
                        <input
                          key={i}
                          type="text"
                          placeholder={`Feature ${i + 1} (e.g. 120Hz display with dynamic refresh rate)`}
                          value={f}
                          onChange={(e) => handleFeatureChange(i, e.target.value)}
                          className={inputCls}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Specifications */}
                  <div>
                    <label className={labelCls}>Specifications</label>
                    <div className="grid grid-cols-2 gap-3">
                      {(CATEGORY_SPECS[category] || CATEGORY_SPECS.Electronics).map(({ label, key }) => (
                        <div key={key}>
                          <label className={`${labelCls} mb-0.5`}>{label}</label>
                          <input
                            type="text"
                            placeholder={label}
                            value={specs[key] || ""}
                            onChange={(e) => handleSpecChange(key, e.target.value)}
                            className={inputCls}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Step 3 — Photos */}
              {step === 3 && (
                <section>
                  <h3 className="font-semibold mb-4">Upload Photos</h3>
                  <label className={`border-2 border-dashed rounded-lg p-8 text-center text-sm block cursor-pointer transition ${
                    isDarkMode ? "border-slate-700 text-slate-400 hover:border-brand-500 bg-slate-900/30" : "border-slate-300 text-slate-600 hover:border-brand-400"
                  }`}>
                    <div className="text-2xl mb-2">☁️</div>
                    <p className="font-medium">Drag & drop photos here</p>
                    <p className="text-xs mt-1">or click to browse</p>
                    <p className={`text-xs mt-2 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>Max 10 photos • JPG, PNG, WEBP</p>
                    <input type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoUpload} />
                  </label>
                  {photos.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      {photos.map((url, i) => (
                        <img key={i} src={url} alt="" className={`w-24 h-20 object-cover rounded-lg border ${isDarkMode ? "border-slate-700" : "border-slate-300"}`} />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Nav buttons */}
              <div className="flex justify-between mt-10">
                <button
                  disabled={step === 1}
                  onClick={() => setStep(step - 1)}
                  className={`px-4 py-2 border rounded-md text-sm disabled:opacity-40 transition ${
                    isDarkMode ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-300 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  Back
                </button>
                {step < steps.length ? (
                  <button onClick={() => setStep(step + 1)} className="bg-brand-600 text-white px-6 py-2 rounded-md text-sm hover:bg-brand-700 transition">
                    Next
                  </button>
                ) : (
                  <button onClick={handleSubmit} disabled={loading} className="bg-brand-600 text-white px-6 py-2 rounded-md text-sm hover:bg-brand-700 transition disabled:opacity-50 disabled:cursor-not-allowed">
                    {loading ? "Posting..." : "Post My Ad"}
                  </button>
                )}
              </div>
            </div>

            {/* ── PREVIEW PANEL ── */}
            <div className="lg:sticky lg:top-6">
              <div className={`text-xs font-semibold uppercase tracking-widest mb-3 ${isDarkMode ? "text-slate-400" : "text-slate-400"}`}>
                Live Preview — How buyers will see your ad
              </div>
              <ProductPreview
                category={category}
                title={title}
                price={price}
                description={description}
                photos={photos}
                features={features}
                specs={specs}
                location={location}
              />
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}