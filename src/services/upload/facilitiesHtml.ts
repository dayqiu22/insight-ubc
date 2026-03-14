import { DefaultTreeAdapterTypes, parse } from "parse5";

export type HtmlDocument = DefaultTreeAdapterTypes.Document;
export type HtmlElement = DefaultTreeAdapterTypes.Element;
type HtmlNode = DefaultTreeAdapterTypes.Node;
type HtmlChildNode = DefaultTreeAdapterTypes.ChildNode;
type HtmlTextNode = DefaultTreeAdapterTypes.TextNode;

const CLASS_ATTRIBUTE = "class";
const TEXT_NODE = "#text";
const WHITESPACE_PATTERN = /\s+/g;

const isElement = (node: HtmlNode): node is HtmlElement => {
	return "tagName" in node;
};

const isTextNode = (node: HtmlNode): node is HtmlTextNode => {
	return node.nodeName === TEXT_NODE;
};

const getChildNodes = (node: HtmlNode): HtmlChildNode[] => {
	if ("childNodes" in node) {
		return node.childNodes;
	}
	return [];
};

const visitElements = (node: HtmlNode, visitor: (element: HtmlElement) => boolean): boolean => {
	if (isElement(node) && visitor(node)) {
		return true;
	}

	for (const child of getChildNodes(node)) {
		if (visitElements(child, visitor)) {
			return true;
		}
	}

	return false;
};

const normalizeWhitespace = (value: string): string => {
	return value.replace(WHITESPACE_PATTERN, " ").trim();
};

const hasClass = (element: HtmlElement, className: string): boolean => {
	const classValue = element.attrs.find((attribute) => attribute.name === CLASS_ATTRIBUTE)?.value ?? "";
	return classValue.split(WHITESPACE_PATTERN).includes(className);
};

export const parseHtmlDocument = (html: string): HtmlDocument | null => {
	if (html.trim().length === 0) {
		return null;
	}
	return parse(html);
};

export const findFirstElementByClass = (node: HtmlNode, className: string): HtmlElement | null => {
	let matchedElement: HtmlElement | null = null;
	visitElements(node, (element) => {
		if (!hasClass(element, className)) {
			return false;
		}

		matchedElement = element;
		return true;
	});
	return matchedElement;
};

export const findDescendantElementsByTagName = (node: HtmlNode, tagName: string): HtmlElement[] => {
	const matchedElements: HtmlElement[] = [];
	visitElements(node, (element) => {
		if (element.tagName === tagName) {
			matchedElements.push(element);
		}
		return false;
	});
	return matchedElements;
};

export const findFirstDescendantElementByTagName = (node: HtmlNode, tagName: string): HtmlElement | null => {
	let matchedElement: HtmlElement | null = null;
	visitElements(node, (element) => {
		if (element.tagName !== tagName) {
			return false;
		}

		matchedElement = element;
		return true;
	});
	return matchedElement;
};

export const getAttributeValue = (element: HtmlElement, attributeName: string): string | null => {
	return element.attrs.find((attribute) => attribute.name === attributeName)?.value ?? null;
};

export const getNormalizedTextContent = (node: HtmlNode): string => {
	if (isTextNode(node)) {
		return normalizeWhitespace(node.value);
	}

	const childText = getChildNodes(node)
		.map((child) => getNormalizedTextContent(child))
		.filter((value) => value.length > 0)
		.join(" ");
	return normalizeWhitespace(childText);
};
