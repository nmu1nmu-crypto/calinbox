const { withXcodeProject } = require('expo/config-plugins');

/** The share extension and the widgets each have an Info.plist, and Expo files both under one reference. Xcode won't open a project where a
 *  file sits in two groups, so the second group gets its own copy. Listed first in app.json, because the first plugin's change runs last. */
module.exports = (config) => withXcodeProject(config, (c) => {
  const project = c.modResults, { PBXGroup: groups, PBXFileReference: files } = project.hash.project.objects, seen = new Set();
  for (const group of Object.values(groups)) for (const child of group.children || []) {
    if (seen.has(child.value) && files[child.value]) {
      const id = project.generateUuid();
      files[id] = { ...files[child.value] }; files[`${id}_comment`] = files[`${child.value}_comment`]; child.value = id;
    }
    seen.add(child.value);
  }
  return c;
});
