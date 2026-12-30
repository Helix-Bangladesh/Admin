/** Homepage strip shown directly below the hero. One image for every screen size. */
export type HomePromiseBarSettings = {
  singletonKey: "home_promise_bar";
  enabled: boolean;
  imageUrl: string;
  altText: string;
};

export type HomePromiseBarUpdateInput = Pick<
  HomePromiseBarSettings,
  "enabled" | "imageUrl" | "altText"
>;
