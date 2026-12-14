import { ImgHTMLAttributes } from "react";

type OptimizedImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  priority?: boolean;
};

export default function OptimizedImage({
  priority = false,
  loading,
  decoding,
  alt,
  ...props
}: OptimizedImageProps) {
  return (
    <img
      alt={alt ?? ""}
      loading={priority ? "eager" : loading ?? "lazy"}
      decoding={decoding ?? "async"}
      fetchPriority={priority ? "high" : "low"}
      {...props}
    />
  );
}
