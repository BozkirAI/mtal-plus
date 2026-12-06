import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { toPublicUrl } from "../lib/data";

interface BrandLogoProps {
  mode: "light" | "dark";
  height?: number;
  showPlus?: boolean;
}

export function BrandLogo({
  mode,
  height = 22,
  showPlus = true,
}: BrandLogoProps) {
  const src = toPublicUrl(
    mode === "dark" ? "brand/bozkiredu-white.png" : "brand/bozkiredu-black.png"
  );

  return (
    <HStack gap={1.5} vAlign="center" style={{ flexShrink: 0 }}>
      <img
        src={src}
        alt="BozkırEdu"
        height={height}
        style={{
          height: `${height}px`,
          width: "auto",
          display: "block",
          objectFit: "contain",
        }}
      />
      {showPlus && (
        <Text
          type="label"
          weight="bold"
          color="accent"
          style={{
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            letterSpacing: "0.02em",
            fontSize: height >= 26 ? "0.95rem" : "0.78rem",
            padding: "2px 6px",
            borderRadius: "4px",
            border: "1px solid var(--color-border-emphasized)",
            background: "var(--color-accent-muted)",
            lineHeight: 1.1,
          }}
        >
          MTAL+
        </Text>
      )}
    </HStack>
  );
}
