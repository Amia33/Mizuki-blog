import type { ClassNameProps } from "./common";

export type AlertType = "info" | "success" | "warning" | "error";

export type AlertProps = ClassNameProps & {
  type?: AlertType;
  title?: string;
};
