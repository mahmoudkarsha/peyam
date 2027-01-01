import sharp from "sharp";
import { expect, it } from "vitest";
import { cleanPhoto } from "./clean-photo.js";

const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#258" } });

it("keeps three sizes, upright, and nothing that was hidden in the photo", async () => {
  const original = await picture(3000, 1500)
    .withExif({
      IFD0: { Make: "A camera" },
      IFD3: { GPSLatitude: "36/1 11/1 0/1" },
    })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  expect((await sharp(original).metadata()).exif).toBeDefined();

  const { LARGE, MEDIUM, SMALL } = await cleanPhoto(original);

  const all = await Promise.all(
    [LARGE, MEDIUM, SMALL].map(async (each) => sharp(each).metadata()),
  );
  // Held on its side, so it is taller than wide.
  expect(all.map(({ width, height }) => [width, height])).toEqual([
    [1024, 2048],
    [512, 1024],
    [160, 320],
  ]);
  expect(all.map(({ format }) => format)).toEqual(["webp", "webp", "webp"]);
  for (const { exif, xmp, iptc, orientation } of all)
    expect([exif, xmp, iptc, orientation]).toEqual(Array(4).fill(undefined));
});

it("never makes a small picture larger", async () => {
  const { LARGE } = await cleanPhoto(await picture(40, 30).png().toBuffer());

  expect(await sharp(LARGE).metadata()).toMatchObject({
    width: 40,
    height: 30,
  });
});

it("doesn't open a picture with more than 50 million pixels", async () => {
  const huge = await picture(10_000, 5001).png().toBuffer();
  // That is what makes it dangerous.
  expect(huge.length).toBeLessThan(1_000_000);

  await expect(cleanPhoto(huge)).rejects.toMatchObject({ reason: "TOO_LARGE" });
});

it("takes exactly 50 million pixels", async () => {
  const large = await picture(10_000, 5000).png().toBuffer();

  await expect(cleanPhoto(large)).resolves.toBeDefined();
});

it.each([
  [
    "a drawing with code",
    "<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'/>",
  ],
  ["no picture", "not a picture"],
])("refuses %s", async (_, content) => {
  await expect(cleanPhoto(Buffer.from(content))).rejects.toMatchObject({
    reason: "UNREADABLE",
  });
});

it("refuses a photo that is cut off", async () => {
  const whole = await picture(800, 600).jpeg().toBuffer();
  const half = whole.subarray(0, whole.length / 2);

  await expect(cleanPhoto(half)).rejects.toMatchObject({
    reason: "UNREADABLE",
  });
});
