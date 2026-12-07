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
          weight="semibold"
          color="secondary"
          style={{
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            letterSpacing: "0.02em",
            fontSize: height >= 26 ? "0.9rem" : "0.75rem",
            padding: "2px 6px",
            borderRadius: "4px",
            border: "1px solid var(--color-border)",
            background: "transparent",
            lineHeight: 1.1,
          }}
        >
          MTAL+
        </Text>
      )}
    </HStack>
  );
}
