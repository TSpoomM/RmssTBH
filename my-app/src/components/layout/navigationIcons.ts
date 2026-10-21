import {
  ChartLine,
  Droplets,
  FlaskConical,
  FileUp,
  ShieldCheck,
  ShoppingCart,
  TriangleAlert,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { PageKey } from "@/src/core/models/page.model";

export const navigationIcons: Record<PageKey, LucideIcon> = {
  purchasing: ShoppingCart,
  topVendors: Trophy,
  drc: Droplets,
  quality: ShieldCheck,
  risk: TriangleAlert,
  analysis: ChartLine,
  import: FileUp,
  sandbox: FlaskConical,
};
