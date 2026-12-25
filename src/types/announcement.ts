export type AnnouncementLinkConfig = {
  enable: boolean;
  text: string;
  url: string;
  external?: boolean;
};

export type AnnouncementConfig = {
  title?: string;
  link?: AnnouncementLinkConfig;
  closable?: boolean;
};
