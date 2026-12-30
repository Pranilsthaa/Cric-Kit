import type { ConfigContext } from "expo/config";
import brand from "./src/constants/brand.json";

export default ({ config }: ConfigContext) => ({
  ...config,
  name: brand.name,
});
