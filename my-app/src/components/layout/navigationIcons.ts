import type { PageKey } from "@/src/core/models/pages";

import {
  ChartLine,
  Droplets,
  FlaskConical,
  FileUp,
  ScrollText,
  UserCog,
  ShieldCheck,
  ShoppingCart,
  TriangleAlert,
  Trophy,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export const navigationIcons: Record<PageKey, LucideIcon> = {
  purchasing: ShoppingCart,
  topVendors: Trophy,
  drc: Droplets,
  quality: ShieldCheck,
  risk: TriangleAlert,
  storage: Warehouse,
  analysis: ChartLine,
  import: FileUp,
  logs: ScrollText,
  roles: UserCog,
  sandbox: FlaskConical,
};
