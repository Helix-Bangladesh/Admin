/** Homepage strip shown directly below the hero. Desktop and phone can use different artwork. */
export type HomePromiseBarSettings = {
  singletonKey: "home_promise_bar";
  enabled: boolean;
  imageUrl: string;
  mobileImageUrl: string;
  altText: string;
};

export type HomePromiseBarUpdateInput = Pick<
  HomePromiseBarSettings,
  "enabled" | "imageUrl" | "mobileImageUrl" | "altText"
>;
