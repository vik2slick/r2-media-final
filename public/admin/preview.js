/* Editor previews: use the site's own styles and blog layout. */
// Show the site's own styles in the blog preview
CMS.registerPreviewStyle("/assets/css/style.css");
CMS.registerPreviewStyle("/assets/css/blog.css");
// Blog preview laid out like the real post page
CMS.registerPreviewTemplate("blog", createClass({
  render: function () {
    var data = this.props.entry.get("data"), cover = data.get("cover");
    return h("article", { className: "section post", style: { paddingTop: "32px" } },
      h("h1", { className: "blog-h1" }, data.get("title")),
      h("p", { className: "lead" }, data.get("description")),
      cover ? h("img", { className: "post-hero", src: this.props.getAsset(cover).toString(), alt: data.get("coverAlt") || "" }) : null,
      h("div", { className: "prose" }, this.props.widgetFor("body")));
  }
}));
