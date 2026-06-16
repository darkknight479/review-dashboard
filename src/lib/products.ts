export type ReviewProduct = {
  source: "amazon_in";
  sourceProductId: string;
  name: string;
  url: string;
};

export const REVIEW_PRODUCTS: ReviewProduct[] = [
  {
    source: "amazon_in",
    sourceProductId: "07vKnqI2",
    name: "AliveCor KardiaMobile product 1",
    url: "https://amzn.in/d/07vKnqI2",
  },
  {
    source: "amazon_in",
    sourceProductId: "01qnlA6F",
    name: "AliveCor KardiaMobile product 2",
    url: "https://amzn.in/d/01qnlA6F",
  },
  {
    source: "amazon_in",
    sourceProductId: "03eooMZA",
    name: "AliveCor KardiaMobile product 3",
    url: "https://amzn.in/d/03eooMZA",
  },
];
