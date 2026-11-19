const path = require("node:path");
const wordpressConfig = require("@wordpress/scripts/config/webpack.config");

module.exports = {
  ...wordpressConfig,
  entry: {
    "blocks/index": path.resolve(__dirname, "src/blocks/index.js"),
    admin: path.resolve(__dirname, "src/admin/index.js"),
    front: path.resolve(__dirname, "src/front/index.ts"),
  },
  devtool: process.env.NODE_ENV === "production" ? false : "source-map",
};
