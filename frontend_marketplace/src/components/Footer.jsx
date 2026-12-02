// Footer component
import { Link } from "react-router-dom";

function Footer() {
  // Render component UI
  return (
    <footer className="bg-slate-950 text-slate-400">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1.3fr_repeat(3,minmax(0,1fr))]">

        {/* Brand */}
        <div>
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-xl font-bold text-white">
              M
            </div>
            <span className="text-xl font-bold text-white">Marketplace</span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-6">
            Buy and sell anything locally.
          </p>
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Quick Links</h3>
          <div className="mt-4 flex flex-col gap-2.5 text-sm">
            <Link to="/" className="transition-colors hover:text-white">Home</Link>
            <Link to="/post-ad" className="transition-colors hover:text-white">Post an Ad</Link>
            <Link to="/my-ads" className="transition-colors hover:text-white">My Ads</Link>
          </div>
        </div>

        {/* Support */}
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Support</h3>
          <div className="mt-4 flex flex-col gap-2.5 text-sm">
            <Link to="/help" className="transition-colors hover:text-white">Help Center</Link>
            <Link to="/safety-tips" className="transition-colors hover:text-white">Safety Tips</Link>
            <Link to="/contact" className="transition-colors hover:text-white">Contact Us</Link>
          </div>
        </div>

        {/* Legal */}
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Legal</h3>
          <div className="mt-4 flex flex-col gap-2.5 text-sm">
            <Link to="/terms-and-conditions" className="transition-colors hover:text-white">Terms and Conditions</Link>
            <Link to="/privacy" className="transition-colors hover:text-white">Privacy Policy</Link>
            <Link to="/cookies" className="transition-colors hover:text-white">Cookies</Link>
          </div>
        </div>

      </div>
      <div className="border-t border-white/10 px-6 py-5 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Marketplace. All rights reserved.
      </div>
    </footer>
  );
}

export default Footer;
