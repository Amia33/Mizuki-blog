import type { ClassNameProps, StylableProps } from "./common";
import type { PostEntry } from "./content";

export type PostImageProps = ClassNameProps & {
  src: string;
  postSlug: string;
  alt: string;
  position?: string;
  width?: number;
  height?: number;
  loading?: "lazy" | "eager";
};

export type PostMetaProps = ClassNameProps & {
  published: Date;
  updated?: Date;
  tags: string[];
  category?: string | null;
  hideTagsForMobile?: boolean;
  hideTags?: boolean;
  hideUpdateDate?: boolean;
};

export type PostCardProps = StylableProps & {
  entry: PostEntry;
  title: string;
  url: string;
  published: Date;
  updated?: Date;
  tags: string[];
  category?: string | null;
  image: string;
  description: string;
  priority?: number;
};

export type PostPageProps = {
  entry: PostEntry;
  prev?: PostEntry;
  next?: PostEntry;
};
