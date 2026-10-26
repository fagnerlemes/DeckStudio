import {
  AppWindow,
  Code2,
  FileText,
  Folder,
  Gamepad2,
  Globe2,
  Image,
  Layers3,
  Music2,
  Palette,
  Play,
  Rocket,
  Sparkles,
  Terminal,
  Video,
  BriefcaseBusiness,
  Monitor,
  type LucideIcon,
} from "lucide-react";
export const icons: Record<string, LucideIcon> = {
  app: AppWindow,
  palette: Palette,
  code: Code2,
  folder: Folder,
  globe: Globe2,
  file: FileText,
  gamepad: Gamepad2,
  layers: Layers3,
  image: Image,
  music: Music2,
  play: Play,
  rocket: Rocket,
  sparkles: Sparkles,
  terminal: Terminal,
  video: Video,
  work: BriefcaseBusiness,
  monitor: Monitor,
};
export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const Component = icons[name] || AppWindow;
  return <Component size={size} strokeWidth={1.7} aria-hidden="true" />;
}
