import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { sql } from "@/lib/db";

async function getChapterData(id: string) {
  try {
    const rows = await sql`
      select 
        c.chapter_number, 
        c.title as chapter_title,
        s.title as series_title, 
        s.cover_image_url
      from chapters c
      join series s on c.series_id = s.id
      where c.id = ${id}
      limit 1
    `;
    return rows[0] || null;
  } catch (error) {
    console.error("Database query failed:", error);
    return null;
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const chapterData = await getChapterData(id);

    if (!chapterData) {
      return new Response("Chapter not found", { status: 404 });
    }

    return new ImageResponse(
      (
        <div
          style={{
            height: "100%",
            width: "100%",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-start",
            backgroundColor: "#09090b", // zinc-950
            backgroundImage: "linear-gradient(to bottom right, #09090b, #1e1b4b, #312e81)", // Dark purple/blue gradient
            padding: "60px",
            color: "white",
            fontFamily: "Inter, sans-serif",
          }}
        >
          {/* Logo - Top Right */}
          <div
            style={{
              position: "absolute",
              top: "50px",
              right: "60px",
              display: "flex",
              alignItems: "center",
              fontSize: "24px",
              fontWeight: 900,
              color: "rgba(255, 255, 255, 0.4)",
              letterSpacing: "0.1em",
            }}
          >
            SACACHISPA
          </div>

          {/* Left: Cover */}
          <div
            style={{
              display: "flex",
              height: "420px",
              width: "280px",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.75), 0 0 40px rgba(79, 70, 229, 0.3)",
              borderRadius: "16px",
              overflow: "hidden",
              backgroundColor: "#1f2937",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {chapterData.cover_image_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={chapterData.cover_image_url}
                alt="Cover"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
            ) : (
              <div style={{ color: "#9ca3af", fontSize: "24px" }}>No Cover</div>
            )}
          </div>

          {/* Right: Info */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginLeft: "60px",
              flex: 1,
              justifyContent: "center",
            }}
          >
            {/* Badges row */}
            <div style={{ display: "flex", gap: "16px", marginBottom: "24px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#4f46e5", // indigo-600
                  color: "white",
                  padding: "6px 20px",
                  borderRadius: "9999px",
                  fontSize: "18px",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                ES
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "rgba(0, 0, 0, 0.3)",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  color: "#e2e8f0", // slate-200
                  padding: "6px 20px",
                  borderRadius: "9999px",
                  fontSize: "18px",
                  fontWeight: 500,
                }}
              >
                SACACHISPA
              </div>
            </div>

            {/* Title */}
            <div
              style={{
                fontSize: "64px",
                fontWeight: 900,
                lineHeight: 1.1,
                marginBottom: "28px",
                display: "-webkit-box",
                WebkitLineClamp: 3,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
                textOverflow: "ellipsis",
                color: "#ffffff",
                textShadow: "0 4px 12px rgba(0,0,0,0.5)",
              }}
            >
              {chapterData.series_title}
            </div>

            {/* Chapter Number */}
            <div
              style={{
                fontSize: "46px",
                fontWeight: 700,
                color: "#818cf8", // indigo-400
                textShadow: "0 2px 8px rgba(0,0,0,0.5)",
              }}
            >
              Chapter {chapterData.chapter_number}
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
      }
    );
  } catch (error: any) {
    console.error("Failed to generate OG image", error);
    return new Response("Failed to generate image", { status: 500 });
  }
}
