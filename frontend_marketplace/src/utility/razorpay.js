// Loads Razorpay Checkout on demand and wraps it in a promise.
const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";
let loading = null;

export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Razorpay failed to load")));
      script.onerror = () => {
        loading = null;
        reject(new Error("Couldn't load the payment window. Check your connection and try again."));
      };
      document.body.appendChild(script);
    });
  }
  return loading;
}

// Resolves with Razorpay's payment ids on success, or { dismissed: true } if the buyer closes the window
export async function openRazorpayCheckout({ keyId, orderId, amount, currency, prefill, description }) {
  const Razorpay = await loadRazorpay();
  return new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      key: keyId,
      order_id: orderId,
      amount,
      currency,
      name: "Marketplace",
      description,
      prefill,
      theme: { color: "#0d9488" },
      handler: (response) =>
        resolve({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        }),
      modal: { ondismiss: () => resolve({ dismissed: true }) },
    });
    checkout.on("payment.failed", (response) => reject(new Error(response?.error?.description || "Payment failed")));
    checkout.open();
  });
}
