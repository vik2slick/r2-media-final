// Photos inserted into a blog post in the CMS are saved as "/src/assets/images/name.jpg".
// Rewrite them to a path relative to the post so Astro resizes and optimizes them like every other photo.
import path from "node:path";

export default function remarkCmsImages() {
  return (tree, file) => {
    const from = path.dirname(file.path || file.history?.[0] || "");
    const walk = (node) => {
      if (node.type === "image" && typeof node.url === "string" && node.url.startsWith("/src/assets/images/") && from) {
        let rel = path.relative(from, path.join(process.cwd(), node.url));
        node.url = rel.startsWith(".") ? rel : "./" + rel;
      }
      (node.children || []).forEach(walk);
    };
    walk(tree);
  };
}
