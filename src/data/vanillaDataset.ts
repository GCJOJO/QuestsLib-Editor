import type { GameDataset } from "../types/QuestTypes";
import { DEFAULT_VANILLA_DATASET as MAIN } from "./defaultVanillaDataset";
import { EXTRA_REGISTRIES, EXTRA_TAGS } from "./vanillaExtras";

export const DEFAULT_VANILLA_DATASET: GameDataset = {
    ...MAIN,
    registries: { ...MAIN.registries, ...EXTRA_REGISTRIES },
    tags: { ...MAIN.tags, ...EXTRA_TAGS },
};
