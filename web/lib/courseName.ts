// A course name short enough for a chip or a text: "Eagle Crest" for "Eagle Crest Golf Club".
export const courseName = (n: string) => n.replace(/\s*\(.*?\)/g, "").replace(/ (Golf Club|Golf Course|Country Club|Golf & CC)$/, "");
