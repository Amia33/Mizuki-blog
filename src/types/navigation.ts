export enum LinkPreset {
  Home = 0,
  Archive = 1,
  About = 2,
  Series = 3,
  Timeline = 4,
  Gallery = 5,
}

export type NavBarLink = {
  name: string;
  url: string;
  external?: boolean;
};

export type NavBarConfig = {
  links: (NavBarLink | LinkPreset)[];
};
