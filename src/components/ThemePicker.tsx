import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useStore, refreshTheme } from "@/lib/store";
import { THEMES, isHex, themeById, type ThemeColors } from "@/lib/theme";
import { canGlass, canPickMaterial } from "@/lib/platform";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

let persistTimer: number | undefined;

/** Applies custom colours live and persists them shortly after the last change. */
function setCustom(next: ThemeColors) {
  const c = useStore.getState().config;
  if (!c) return;
  useStore.setState({ config: { ...c, theme: "custom", customTheme: next } });
  refreshTheme();
  window.clearTimeout(persistTimer);
  persistTimer = window.setTimeout(() => {
    useStore.getState().setConfig({ theme: "custom", customTheme: next });
  }, 350);
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setText(value), [value]);
  return (
    <div className="flex min-h-9 items-center justify-between gap-6">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`${label} colour`}
          onClick={() => input.current?.click()}
          className="relative size-7 rounded-md border"
          style={{ background: value }}
        >
          <input
            ref={input}
            type="color"
            value={isHex(value) && value.length === 7 ? value : "#000000"}
            onChange={(e) => onChange(e.target.value)}
            className="pointer-events-none absolute inset-0 opacity-0"
            tabIndex={-1}
          />
        </button>
        <input
          value={text}
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            if (isHex(e.target.value)) onChange(e.target.value);
          }}
          onBlur={() => setText(value)}
          className="h-8 w-24 rounded-md border bg-transparent px-2 font-mono text-[12px] uppercase outline-none focus:border-ring"
        />
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-6">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function ThemePicker() {
  const config = useStore((s) => s.config);
  if (!config) return null;
  const active = themeById(config.theme).id;
  const setConfig = useStore.getState().setConfig;

  const choose = (id: string) => {
    if (id !== "custom") return setConfig({ theme: id });
    // First time on Custom: start from whatever theme is showing now.
    const def = themeById("custom");
    const untouched =
      config.customTheme.bg === def.bg && config.customTheme.fg === def.fg && config.customTheme.accent === def.accent;
    const from = themeById(active);
    setConfig({
      theme: "custom",
      customTheme:
        untouched && active !== "custom" ? { bg: from.bg, fg: from.fg, accent: from.accent } : config.customTheme,
    });
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {THEMES.map((t) => {
          const colors: ThemeColors = t.id === "custom" ? config.customTheme : t;
          const on = active === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => choose(t.id)}
              className={cn(
                "group flex flex-col items-center gap-1.5 rounded-lg p-1 text-[11px] text-muted-foreground hover:text-foreground",
                on && "text-foreground",
              )}
            >
              <span
                className={cn(
                  "relative flex h-12 w-full items-end justify-between overflow-hidden rounded-md border p-1.5 transition-shadow",
                  on && "ring-2 ring-brand ring-offset-2 ring-offset-background",
                )}
                style={{
                  background:
                    canGlass && config.translucent
                      ? `linear-gradient(135deg, ${colors.accent}66, ${colors.bg}d9 45%, ${colors.bg}b3 70%, ${colors.fg}33)`
                      : colors.bg,
                }}
              >
                <span className="text-[13px] leading-none font-medium" style={{ color: colors.fg }}>
                  Aa
                </span>
                <span className="size-2.5 rounded-full" style={{ background: colors.accent }} />
                {on && <Check className="absolute top-1 right-1 size-3" style={{ color: colors.fg }} />}
              </span>
              {t.label}
            </button>
          );
        })}
      </div>
      <div className="pt-1">
        {active === "custom" && (
          <>
            <ColorField
              label="Background"
              value={config.customTheme.bg}
              onChange={(bg) => setCustom({ ...config.customTheme, bg })}
            />
            <ColorField
              label="Text"
              value={config.customTheme.fg}
              onChange={(fg) => setCustom({ ...config.customTheme, fg })}
            />
            <ColorField
              label="Accent"
              value={config.customTheme.accent}
              onChange={(accent) => setCustom({ ...config.customTheme, accent })}
            />
          </>
        )}
        {canGlass && (
          <Row label="Translucent">
            <Switch checked={config.translucent} onCheckedChange={(v) => setConfig({ translucent: v })} />
          </Row>
        )}
        {canGlass && canPickMaterial && config.translucent && (
          <Row label="Material">
            <Select value={config.material} onValueChange={(v) => setConfig({ material: v as "mica" | "acrylic" })}>
              <SelectTrigger size="sm" className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mica">Mica</SelectItem>
                <SelectItem value="acrylic">Acrylic</SelectItem>
              </SelectContent>
            </Select>
          </Row>
        )}
      </div>
    </div>
  );
}
