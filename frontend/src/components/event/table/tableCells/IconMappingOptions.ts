export interface IconMapping {
  value: string | number;
  // null shows no icon for this value instead of the fallback.
  icon: string | null;
  color: string;
}

export interface IconMappingFallback {
  icon?: string | undefined;
  color?: string | undefined;
}

export interface IconMappingOptions {
  mappings?: IconMapping[];
  fallback?: IconMappingFallback | undefined;
}
