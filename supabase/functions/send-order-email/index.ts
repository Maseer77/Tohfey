// ==========================================================================
// TOHFEY — Order Confirmation Email (Supabase Edge Function + Resend)
// Triggered by Database Webhook on INSERT into public.orders
// ==========================================================================

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") || "Tohfey <orders@tohfey.com>";
const BUSINESS_EMAIL = Deno.env.get("BUSINESS_EMAIL") || "mehreenshemle@gmail.com";
const SITE_URL = (Deno.env.get("SITE_URL") || "https://tohfey.com").replace(/\/+$/, "");
const WHATSAPP_NUMBER = "919892238706";

interface OrderItem {
  product_id?: string;
  product_name?: string;
  name?: string;
  product_price?: number;
  price?: number;
  product_category?: string;
  category?: string;
  quantity?: number;
  total_amount?: number;
}

interface OrderRecord {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  delivery_address: string;
  delivery_city: string;
  delivery_date: string;
  special_instructions: string;
  payment_method: string;
  product_name: string;
  product_price: number;
  product_category: string;
  quantity: number;
  total_amount: number;
  items?: OrderItem[] | string;
  payment_proof_url?: string;
  status: string;
  created_at: string;
}

function extractPaymentProof(order: OrderRecord): string {
  if (order.payment_proof_url && typeof order.payment_proof_url === "string" && order.payment_proof_url.trim()) {
    return order.payment_proof_url.trim();
  }
  if (order.special_instructions) {
    const match = order.special_instructions.match(/\[Payment Proof:\s*([^\]]+)\]/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return "";
}

function cleanSpecialInstructions(text?: string): string {
  if (!text) return "";
  return text.replace(/\[Payment Proof:[^\]]+\]/gi, "").trim();
}

function escapeHtml(text: unknown): string {
  if (text === null || text === undefined) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

interface ParsedItem {
  name: string;
  price: number;
  quantity: number;
  total: number;
  category: string;
}

function parseOrderItems(order: OrderRecord): ParsedItem[] {
  let list: any[] = [];
  if (Array.isArray(order.items)) {
    list = order.items;
  } else if (typeof order.items === "string" && order.items.trim()) {
    try {
      const parsed = JSON.parse(order.items);
      if (Array.isArray(parsed)) list = parsed;
    } catch (_) {}
  }

  if (list && list.length > 0) {
    return list.map((item) => {
      const name = item.product_name || item.name || "Artisanal Tohfa";
      const price = Number(item.product_price ?? item.price ?? 0);
      const quantity = Math.max(1, parseInt(item.quantity) || 1);
      const total = Number(item.total_amount ?? (price * quantity));
      const category = item.product_category || item.category || "";
      return { name, price, quantity, total, category };
    });
  }

  return [{
    name: order.product_name || "Custom Tohfa",
    price: Number(order.product_price) || 0,
    quantity: Math.max(1, parseInt(String(order.quantity)) || 1),
    total: Number(order.total_amount) || 0,
    category: order.product_category || ""
  }];
}

// --------------------------------------------------------------------------
// Beautiful branded HTML email template
// --------------------------------------------------------------------------
function buildCustomerEmail(order: OrderRecord, siteUrl: string = SITE_URL): string {
  const items = parseOrderItems(order);
  const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);
  const orderDate = new Date(order.created_at).toLocaleDateString("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const paymentLabel =
    order.payment_method === "online"
      ? "UPI / Online Payment"
      : "Cash on Delivery";

  const deliveryDisplay = order.delivery_date
    ? new Date(order.delivery_date).toLocaleDateString("en-IN", {
        weekday: "short",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "To be confirmed";

  const trackingUrl = `${siteUrl}/track.html?id=${encodeURIComponent(order.id)}`;
  const paymentProofUrl = extractPaymentProof(order);
  const cleanInstructions = cleanSpecialInstructions(order.special_instructions);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order Confirmed — Tohfey</title>
</head>
<body style="margin:0;padding:0;background-color:#f8f5f0;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8f5f0;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          
          <!-- Header Banner -->
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a2e 0%,#16213e 50%,#0f3460 100%);padding:40px 32px;text-align:center;">
              <h1 style="margin:0 0 4px;font-size:28px;letter-spacing:6px;color:#E4A853;font-weight:700;">TOHFEY</h1>
              <p style="margin:0;font-size:12px;letter-spacing:3px;color:rgba(228,168,83,0.7);text-transform:uppercase;">Curated Luxury Gifting</p>
            </td>
          </tr>

          <!-- Success Badge -->
          <tr>
            <td style="padding:32px 32px 8px;text-align:center;">
              <div style="display:inline-block;width:64px;height:64px;line-height:64px;font-size:32px;background:linear-gradient(135deg,#f0e6d3,#fdf6ec);border-radius:50%;margin-bottom:16px;">🎉</div>
              <h2 style="margin:0 0 8px;font-size:22px;color:#1a1a2e;font-weight:600;">Your Order is Confirmed!</h2>
              <p style="margin:0;font-size:14px;color:#6b7280;line-height:1.5;">Thank you for choosing Tohfey, ${order.customer_name.split(" ")[0]}! Our artisans are preparing your gift with love.</p>
            </td>
          </tr>

          <!-- Order ID Card -->
          <tr>
            <td style="padding:16px 32px 8px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(135deg,#1a1a2e,#16213e);border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:20px 24px;text-align:center;">
                    <p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;color:rgba(228,168,83,0.7);text-transform:uppercase;">Your Tohfey Order ID</p>
                    <p style="margin:0;font-size:24px;font-weight:700;color:#E4A853;letter-spacing:2px;">${order.id}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Live Order Tracking CTA -->
          <tr>
            <td style="padding:8px 32px 16px;text-align:center;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center">
                    <a href="${trackingUrl}" target="_blank" style="display:inline-block;width:100%;box-sizing:border-box;padding:16px 24px;background:linear-gradient(135deg,#E4A853 0%,#C59160 100%);color:#1a1a2e;text-decoration:none;border-radius:12px;font-size:15px;font-weight:700;letter-spacing:0.5px;box-shadow:0 4px 16px rgba(197,145,96,0.35);text-align:center;">
                      🔍 Track Your Order Live
                    </a>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top:8px;">
                    <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.4;">
                      Click to check real-time status as our team crafts, packs, and delivers your gift.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Order Details & Products Breakdown -->
          <tr>
            <td style="padding:16px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e1db;border-radius:12px;overflow:hidden;background:#ffffff;">
                <tr>
                  <td style="padding:16px 20px;background:#fdf9f3;border-bottom:1px solid #ede8de;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td>
                          <p style="margin:0;font-size:12px;letter-spacing:1.5px;color:#a0916e;text-transform:uppercase;font-weight:700;">🎁 Curated Gift Items (${items.length} ${items.length === 1 ? 'item' : 'items'})</p>
                        </td>
                        <td align="right">
                          <span style="font-size:11px;background:#f3e8d7;color:#9E6C3B;padding:4px 10px;border-radius:12px;font-weight:600;letter-spacing:0.5px;">${paymentLabel}</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 20px 16px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;width:100%;">
                      <thead>
                        <tr style="border-bottom:1.5px solid #f0ece4;">
                          <th align="left" style="padding:10px 0 8px;font-size:11px;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Product</th>
                          <th align="center" style="padding:10px 8px 8px;font-size:11px;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;font-weight:600;width:55px;">Qty</th>
                          <th align="right" style="padding:10px 0 8px;font-size:11px;color:#9ca3af;text-transform:uppercase;letter-spacing:1px;font-weight:600;width:95px;">Price</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${items.map((it) => `
                        <tr style="border-bottom:1px solid #f6f3ee;">
                          <td style="padding:14px 0;vertical-align:middle;">
                            <p style="margin:0;font-size:14px;color:#1a1a2e;font-weight:600;line-height:1.4;">${escapeHtml(it.name)}</p>
                            ${it.category ? `<p style="margin:2px 0 0;font-size:11px;color:#C59160;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">${escapeHtml(it.category)}</p>` : ''}
                          </td>
                          <td align="center" style="padding:14px 8px;font-size:14px;color:#1a1a2e;font-weight:600;vertical-align:middle;">
                            × ${it.quantity}
                          </td>
                          <td align="right" style="padding:14px 0;font-size:14px;color:#1a1a2e;font-weight:600;vertical-align:middle;">
                            ₹${Number(it.total || it.price * it.quantity).toLocaleString("en-IN")}
                          </td>
                        </tr>
                        `).join("")}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td colspan="2" style="padding:12px 0 4px;font-size:13px;color:#6b7280;">Subtotal (${totalUnits} total units)</td>
                          <td align="right" style="padding:12px 0 4px;font-size:13px;color:#1a1a2e;font-weight:600;">₹${Number(order.total_amount).toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td colspan="2" style="padding:4px 0 12px;font-size:12px;color:#166534;">Tohfey Signature Luxury Gift Packaging</td>
                          <td align="right" style="padding:4px 0 12px;font-size:12px;color:#166534;font-weight:700;">FREE</td>
                        </tr>
                        <tr style="border-top:1.5px solid #f0ece4;">
                          <td colspan="2" style="padding:14px 0 0;font-size:15px;color:#1a1a2e;font-weight:700;">Total Price</td>
                          <td align="right" style="padding:14px 0 0;font-size:22px;color:#E4A853;font-weight:800;">₹${Number(order.total_amount).toLocaleString("en-IN")}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Delivery Info -->
          <tr>
            <td style="padding:8px 32px 16px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e1db;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:16px 20px;background:#fdf9f3;">
                    <p style="margin:0;font-size:12px;letter-spacing:1.5px;color:#a0916e;text-transform:uppercase;font-weight:600;">📦 Delivery Information</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 20px;">
                    <p style="margin:0;font-size:12px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;">Delivery Address</p>
                    <p style="margin:4px 0 0;font-size:14px;color:#1a1a2e;line-height:1.5;">${order.delivery_address}${order.delivery_city ? ", " + order.delivery_city : ""}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:0 20px 14px;">
                    <p style="margin:0;font-size:12px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;">Preferred Delivery Date</p>
                    <p style="margin:4px 0 0;font-size:14px;color:#1a1a2e;font-weight:600;">${deliveryDisplay}</p>
                  </td>
                </tr>
                ${
                  cleanInstructions
                    ? `
                <tr>
                  <td style="padding:0 20px 14px;">
                    <p style="margin:0;font-size:12px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.5px;">Special Instructions</p>
                    <p style="margin:4px 0 0;font-size:14px;color:#1a1a2e;line-height:1.5;font-style:italic;">"${escapeHtml(cleanInstructions)}"</p>
                  </td>
                </tr>`
                    : ""
                }
              </table>
            </td>
          </tr>

          ${
            paymentProofUrl
              ? `
          <!-- Payment Proof Attachment Showcase -->
          <tr>
            <td style="padding:8px 32px 16px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e1db;border-radius:12px;overflow:hidden;background:#ffffff;">
                <tr>
                  <td style="padding:14px 20px;background:#fdf9f3;border-bottom:1px solid #ede8de;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td>
                          <p style="margin:0;font-size:12px;letter-spacing:1.5px;color:#a0916e;text-transform:uppercase;font-weight:700;">📸 Payment Proof (Attached)</p>
                        </td>
                        <td align="right">
                          <span style="font-size:11px;background:#e0f2fe;color:#0369a1;padding:4px 10px;border-radius:12px;font-weight:700;letter-spacing:0.5px;">✓ Attached Proof</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:18px 20px;text-align:center;">
                    <p style="margin:0 0 14px;font-size:13px;color:#4b5563;line-height:1.5;text-align:left;">
                      Your UPI payment confirmation screenshot is attached to this email and displayed below as official payment proof for your order.
                    </p>
                    <div style="display:inline-block;border:1px solid #e5e7eb;border-radius:10px;padding:8px;background:#f9fafb;box-shadow:0 2px 10px rgba(0,0,0,0.06);max-width:380px;width:100%;box-sizing:border-box;">
                      <a href="${escapeHtml(paymentProofUrl)}" target="_blank" style="display:block;text-decoration:none;">
                        <img src="${escapeHtml(paymentProofUrl)}" alt="Payment Proof Screenshot - Order #${escapeHtml(order.id)}" style="display:block;width:100%;height:auto;max-height:360px;object-fit:contain;border-radius:6px;margin:0 auto;" />
                      </a>
                    </div>
                    <div style="margin-top:12px;">
                      <a href="${escapeHtml(paymentProofUrl)}" target="_blank" style="display:inline-block;padding:8px 18px;background:#fef7ee;color:#9E6C3B;font-size:12px;font-weight:700;text-decoration:none;border-radius:8px;border:1px solid #fde3c2;">
                        🔍 View Full Size Screenshot
                      </a>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
              : ""
          }

          <!-- What's Next -->
          <tr>
            <td style="padding:8px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;">
                <tr>
                  <td style="padding:20px;">
                    <p style="margin:0 0 8px;font-size:14px;font-weight:600;color:#166534;">✅ What happens next?</p>
                    <p style="margin:0 0 10px;font-size:13px;color:#15803d;line-height:1.6;">Our team will contact you shortly to confirm your order details, discuss any customization preferences, and arrange delivery scheduling.</p>
                    <p style="margin:0;font-size:12px;color:#166534;line-height:1.5;">You can check your order status anytime with Order ID <strong>${order.id}</strong> on our <a href="${trackingUrl}" style="color:#166534;font-weight:700;text-decoration:underline;">Live Order Tracker</a>.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- WhatsApp CTA -->
          <tr>
            <td style="padding:20px 32px;text-align:center;">
              <a href="https://wa.me/${WHATSAPP_NUMBER}?text=Hi%20Tohfey!%20My%20order%20ID%20is%20${encodeURIComponent(order.id)}" 
                 style="display:inline-block;padding:14px 32px;background:linear-gradient(135deg,#25D366,#128C7E);color:#ffffff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;letter-spacing:0.3px;">
                💬 Chat with us on WhatsApp
              </a>
              <p style="margin:10px 0 0;font-size:12px;color:#9ca3af;">For urgent queries or order changes</p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 32px;background:#faf8f5;border-top:1px solid #e5e1db;text-align:center;">
              <p style="margin:0 0 4px;font-size:18px;letter-spacing:4px;color:#a0916e;font-weight:600;">TOHFEY</p>
              <p style="margin:0 0 10px;font-size:12px;color:#9ca3af;">Personalized Gifts • Curated with Love</p>
              <p style="margin:0 0 12px;font-size:12px;">
                <a href="${trackingUrl}" style="color:#C59160;text-decoration:none;font-weight:600;margin:0 8px;">Track This Order</a> • 
                <a href="${siteUrl}" style="color:#6b7280;text-decoration:none;margin:0 8px;">Visit Website</a>
              </p>
              <p style="margin:0;font-size:11px;color:#c4b99a;">© ${new Date().getFullYear()} Tohfey Inc. All rights reserved.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// --------------------------------------------------------------------------
// Internal notification email for the business owner
// --------------------------------------------------------------------------
function buildBusinessNotificationEmail(order: OrderRecord): string {
  const paymentLabel =
    order.payment_method === "online" ? "UPI / Online" : "COD";
  const orderDate = new Date(order.created_at).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const items = parseOrderItems(order);
  const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);

  const paymentProofUrl = extractPaymentProof(order);
  const cleanNotes = cleanSpecialInstructions(order.special_instructions);

  return `
<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:20px;background:#f4f4f4;font-family:'Segoe UI',Tahoma,sans-serif;">
  <table width="560" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.06);">
    <tr>
      <td style="background:#1a1a2e;padding:20px 24px;">
        <h2 style="margin:0;color:#E4A853;font-size:16px;">🔔 New Tohfey Order Received (${items.length} ${items.length === 1 ? 'item' : 'items'})!</h2>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 24px;">
        <table width="100%" cellspacing="0" cellpadding="4">
          <tr><td style="color:#888;font-size:12px;width:120px;">ORDER ID</td><td style="font-weight:700;color:#1a1a2e;font-size:15px;">${escapeHtml(order.id)}</td></tr>
          <tr><td style="color:#888;font-size:12px;">DATE</td><td>${escapeHtml(orderDate)}</td></tr>
          <tr><td colspan="2" style="border-bottom:1px solid #eee;padding:4px 0;"></td></tr>
          <tr><td style="color:#888;font-size:12px;">CUSTOMER</td><td style="font-weight:600;">${escapeHtml(order.customer_name)}</td></tr>
          <tr><td style="color:#888;font-size:12px;">PHONE</td><td><a href="https://wa.me/${order.customer_phone.replace(/\D/g, "")}" style="color:#25D366;font-weight:600;">${escapeHtml(order.customer_phone)}</a></td></tr>
          ${order.customer_email ? `<tr><td style="color:#888;font-size:12px;">EMAIL</td><td>${escapeHtml(order.customer_email)}</td></tr>` : ""}
          <tr><td colspan="2" style="border-bottom:1px solid #eee;padding:4px 0;"></td></tr>
          <tr>
            <td style="color:#888;font-size:12px;vertical-align:top;padding-top:8px;">ITEMS (${items.length})</td>
            <td style="padding:4px 0 8px;">
              <table width="100%" cellspacing="0" cellpadding="4" style="border-collapse:collapse;">
                <thead>
                  <tr style="border-bottom:1px solid #f0ece4;">
                    <th align="left" style="font-size:11px;color:#888;font-weight:600;padding:4px 0;">Product</th>
                    <th align="center" style="font-size:11px;color:#888;font-weight:600;padding:4px 6px;width:40px;">Qty</th>
                    <th align="right" style="font-size:11px;color:#888;font-weight:600;padding:4px 0;width:80px;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  ${items.map(it => `
                  <tr style="border-bottom:1px solid #f6f3ee;">
                    <td style="font-weight:600;font-size:13px;color:#1a1a2e;padding:6px 0;">
                      ${escapeHtml(it.name)}
                      ${it.category ? `<br><small style="color:#a0916e;font-size:10.5px;">${escapeHtml(it.category)}</small>` : ''}
                    </td>
                    <td style="font-size:13px;color:#666;text-align:center;padding:6px;">× ${it.quantity}</td>
                    <td style="font-weight:700;font-size:13px;text-align:right;color:#1a1a2e;padding:6px 0;">₹${Number(it.total || it.price * it.quantity).toLocaleString("en-IN")}</td>
                  </tr>
                  `).join('')}
                </tbody>
              </table>
            </td>
          </tr>
          <tr>
            <td style="color:#888;font-size:12px;">TOTAL PRICE</td>
            <td style="font-weight:700;color:#E4A853;font-size:18px;">₹${Number(order.total_amount).toLocaleString("en-IN")} (${totalUnits} total units)</td>
          </tr>
          <tr><td style="color:#888;font-size:12px;">PAYMENT</td><td>${escapeHtml(paymentLabel)}</td></tr>
          ${paymentProofUrl ? `
          <tr>
            <td style="color:#888;font-size:12px;vertical-align:top;padding-top:6px;">PAYMENT PROOF</td>
            <td style="padding:4px 0 8px;">
              <a href="${escapeHtml(paymentProofUrl)}" target="_blank" style="display:inline-block;border:1px solid #ddd;border-radius:8px;overflow:hidden;background:#fafafa;padding:6px;max-width:260px;">
                <img src="${escapeHtml(paymentProofUrl)}" alt="Payment Proof" style="display:block;max-width:100%;max-height:220px;object-fit:contain;border-radius:4px;" />
              </a>
              <div style="margin-top:4px;">
                <a href="${escapeHtml(paymentProofUrl)}" target="_blank" style="color:#0284c7;font-size:12px;font-weight:600;text-decoration:none;">
                  📎 View Full Screenshot Attached
                </a>
              </div>
            </td>
          </tr>` : ""}
          <tr><td colspan="2" style="border-bottom:1px solid #eee;padding:4px 0;"></td></tr>
          <tr><td style="color:#888;font-size:12px;">DELIVERY TO</td><td>${escapeHtml(order.delivery_address)}, ${escapeHtml(order.delivery_city)}</td></tr>
          <tr><td style="color:#888;font-size:12px;">DELIVERY DATE</td><td style="font-weight:600;">${escapeHtml(order.delivery_date || "TBD")}</td></tr>
          ${cleanNotes ? `<tr><td style="color:#888;font-size:12px;">NOTES</td><td style="font-style:italic;">"${escapeHtml(cleanNotes)}"</td></tr>` : ""}
        </table>
        <div style="margin-top:16px;text-align:center;">
          <a href="https://wa.me/${order.customer_phone.replace(/\D/g, "")}?text=Hi%20${encodeURIComponent(order.customer_name.split(" ")[0])}!%20This%20is%20Tohfey.%20We%20received%20your%20order%20${encodeURIComponent(order.id)}.%20Let%20us%20confirm%20the%20details!" 
             style="display:inline-block;padding:10px 24px;background:#25D366;color:#fff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">
            💬 WhatsApp Customer
          </a>
        </div>
      </td>
    </tr>
  </table>
</body></html>`;
}

// --------------------------------------------------------------------------
// Main handler — receives webhook payload from Supabase
// --------------------------------------------------------------------------
Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
      },
    });
  }

  try {
    // Webhook payload structure from Supabase Database Webhooks
    const payload = await req.json();
    const order: OrderRecord = payload.record;

    if (!order || !order.id) {
      return new Response(
        JSON.stringify({ error: "No order record in payload" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!RESEND_API_KEY) {
      console.error("RESEND_API_KEY is not set");
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const paymentProofUrl = extractPaymentProof(order);
    const attachments: Array<{ filename: string; path?: string; content?: string }> = [];
    if (paymentProofUrl) {
      if (paymentProofUrl.startsWith("data:")) {
        const parts = paymentProofUrl.split(",");
        const base64 = parts[1];
        if (base64) {
          attachments.push({
            filename: `payment_proof_${order.id}.jpg`,
            content: base64,
          });
        }
      } else if (paymentProofUrl.startsWith("http")) {
        attachments.push({
          filename: `payment_proof_${order.id}.jpg`,
          path: paymentProofUrl,
        });
      }
    }

    const emailsToSend: Promise<Response>[] = [];

    // 1. Send confirmation email to the customer (if they provided email)
    if (order.customer_email && order.customer_email.includes("@")) {
      const customerEmailPayload: Record<string, unknown> = {
        from: FROM_EMAIL,
        to: [order.customer_email],
        subject: `✨ Order Confirmed — ${order.id} | Tohfey`,
        html: buildCustomerEmail(order),
      };
      if (attachments.length > 0) {
        customerEmailPayload.attachments = attachments;
      }

      const customerEmailPromise = fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify(customerEmailPayload),
      });
      emailsToSend.push(customerEmailPromise);
      console.log(`📧 Sending customer email to: ${order.customer_email} (attachments: ${attachments.length})`);
    } else {
      console.log(`ℹ️ No customer email provided for order ${order.id}, skipping customer email.`);
    }

    // 2. Send notification email to the business owner
    if (BUSINESS_EMAIL && BUSINESS_EMAIL.includes("@")) {
      const parsedItems = parseOrderItems(order);
      const itemsCountLabel = `${parsedItems.length} ${parsedItems.length === 1 ? 'item' : 'items'}`;
      const businessEmailPayload: Record<string, unknown> = {
        from: FROM_EMAIL,
        to: [BUSINESS_EMAIL],
        subject: `🔔 New Order ${order.id} — ₹${Number(order.total_amount).toLocaleString("en-IN")} (${itemsCountLabel}) | ${order.customer_name}`,
        html: buildBusinessNotificationEmail(order),
      };
      if (attachments.length > 0) {
        businessEmailPayload.attachments = attachments;
      }

      const businessEmailPromise = fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify(businessEmailPayload),
      });
      emailsToSend.push(businessEmailPromise);
      console.log(`📧 Sending business notification to: ${BUSINESS_EMAIL}`);
    }

    // Send all emails in parallel
    const results = await Promise.allSettled(emailsToSend);
    const summary = results.map((r, i) => ({
      index: i,
      status: r.status,
      ...(r.status === "fulfilled"
        ? { httpStatus: r.value.status }
        : { error: (r as PromiseRejectedResult).reason?.message }),
    }));

    console.log(`✅ Email dispatch complete for order ${order.id}:`, JSON.stringify(summary));

    return new Response(
      JSON.stringify({
        success: true,
        order_id: order.id,
        emails_sent: emailsToSend.length,
        results: summary,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("Edge function error:", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
