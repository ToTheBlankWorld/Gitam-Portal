import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import axios from "axios";
import * as cheerio from "cheerio";

function decrypt(encryptedText: string, key: string): string {
  const parts = encryptedText.split(":");
  const iv = Buffer.from(parts[0], "hex");
  const encrypted = parts[1];
  const decipher = crypto.createDecipheriv(
    "aes-256-cbc",
    Buffer.from(key.padEnd(32, "0").slice(0, 32)),
    iv
  );
  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

interface Event {
  id: string;
  title: string;
  description: string;
  date: string;
  time?: string;
  venue?: string;
  category?: string;
  registrationLink?: string;
  imageUrl?: string;
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("gitamrepo_session")?.value;

    if (!sessionCookie) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const encryptionKey = process.env.SESSION_SECRET || "default-key-change-this";
    const sessionData = JSON.parse(decrypt(sessionCookie, encryptionKey));

    if (!sessionData.gapiSessionId || sessionData.expiresAt < Date.now()) {
      return NextResponse.json({ error: "Session expired" }, { status: 401 });
    }

    // Fetch events from gevents.gitam.edu
    const eventsUrl = "https://gevents.gitam.edu/eventcalender/?uid=1oi5nDnQhR7AiCzkhcXm2l4NTnYXMqWm&type=student";
    
    const response = await axios.get(eventsUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      timeout: 10000,
    });

    const $ = cheerio.load(response.data);
    const events: Event[] = [];

    // Parse event cards from the page
    // Common selectors for event listings
    $(".event-card, .event-item, .card, [class*='event']").each((i, el) => {
      const $el = $(el);
      
      // Try to extract event details
      const title = $el.find("h3, h4, h5, .title, .event-title, .card-title").first().text().trim();
      const description = $el.find("p, .description, .event-description, .card-text").first().text().trim();
      const dateText = $el.find(".date, .event-date, [class*='date']").first().text().trim();
      const venue = $el.find(".venue, .location, [class*='venue'], [class*='location']").first().text().trim();
      const category = $el.find(".category, .tag, .badge").first().text().trim();
      
      // Find registration link
      let registrationLink = $el.find("a[href*='register'], a[href*='event'], .btn, .register-btn").first().attr("href");
      if (registrationLink && !registrationLink.startsWith("http")) {
        registrationLink = `https://gevents.gitam.edu${registrationLink}`;
      }
      
      // Find image
      let imageUrl = $el.find("img").first().attr("src");
      if (imageUrl && !imageUrl.startsWith("http")) {
        imageUrl = `https://gevents.gitam.edu${imageUrl}`;
      }
      
      if (title && title.length > 2) {
        events.push({
          id: `event-${i}`,
          title,
          description: description || "No description available",
          date: dateText || "TBD",
          venue: venue || undefined,
          category: category || undefined,
          registrationLink: registrationLink || undefined,
          imageUrl: imageUrl || undefined,
        });
      }
    });

    // If no structured events found, try alternate parsing
    if (events.length === 0) {
      // Try to find any event-like content
      $("article, .post, .item").each((i, el) => {
        const $el = $(el);
        const title = $el.find("h1, h2, h3, h4").first().text().trim();
        const description = $el.find("p").first().text().trim();
        
        if (title && title.length > 3) {
          events.push({
            id: `event-${i}`,
            title,
            description: description || "",
            date: "Check portal for details",
          });
        }
      });
    }

    return NextResponse.json({
      success: true,
      events,
      sourceUrl: eventsUrl,
    });
  } catch (error) {
    console.error("[API] Error fetching events:", error);
    return NextResponse.json(
      { 
        error: "Failed to fetch events data",
        events: [], 
        sourceUrl: "https://gevents.gitam.edu/eventcalender/" 
      },
      { status: 200 } // Return 200 with empty events so page still works
    );
  }
}
