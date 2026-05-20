import { extractUnitPrice } from "./helpers";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

export const fetchPlacementRelatedData = async (nodeId) => {
  if (nodeId == null) return [];

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/spPeggingDmt/lineSectionType/${encodeURIComponent(nodeId)}`
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch related data: ${response.status}`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      const text = await response.text();
      throw new Error(
        `Expected JSON but got ${contentType || "text"}. Preview: ${text.slice(0, 300)}`
      );
    }

    const relatedData = await response.json();
    return Array.isArray(relatedData)
      ? relatedData.filter((item) => {
          const dept = item?.id?.deptId ?? item?.DEPT_ID ?? item?.deptId ?? null;
          return String(dept) === "4" || Number(dept) === 4;
        })
      : [];
  } catch (error) {
    console.error("Error fetching related data:", error);
    return [];
  }
};

export const createPlacementMarker = ({
  node,
  latLng,
  relatedData = [],
  src = null,
  placementSource = "drag-drop",
  placementMeta = null,
  markerKind = null,
}) => {
  const totalCost = relatedData.reduce((sum, item) => {
    const qty = item.estimateQty != null ? Number(item.estimateQty) : 1;
    const unitPrice = extractUnitPrice(item);
    return sum + unitPrice * qty;
  }, 0);

  return {
    id: Date.now(),
    nodeId: node?.id,
    name: node?.name || "Material",
    src,
    latLng,
    scale: 1,
    rotation: 0,
    markerKind,
    placementSource,
    placementMeta,
    relatedData,
    summary: {
      totalCost,
      itemCount: relatedData.length,
    },
  };
};

export const mergePlacementMaterials = ({
  prevMaterials = [],
  node,
  relatedData = [],
}) => {
  const nodeId = node?.id;
  const nodeName = node?.name || "Material";
  const updatedMaterials = [...prevMaterials];
  let matchedRelatedIndex = null;
  const existingMaterialIndex = updatedMaterials.findIndex(
    (material) => material.code === nodeId
  );

  if (existingMaterialIndex !== -1) {
    const existing = updatedMaterials[existingMaterialIndex];
    const unitPrice = existing.unitPrice || 0;
    updatedMaterials[existingMaterialIndex] = {
      ...existing,
      qty: (existing.qty || 0) + 1,
      tot: (existing.tot || 0) + unitPrice,
    };
  } else {
    let mainUnitPrice = 0;
    let mainEstimateQtyOld = 0;
    let mainTolerance = "";
    let mainUom = "NOS";
    let mainResCd = null;
    let mainDeptId = null;
    let mainLineSectionTypeId = null;
    let mainResType = null;
    let mainDesc = nodeName;

    if (Array.isArray(relatedData) && relatedData.length > 0) {
      const matchIndex = relatedData.findIndex((it) => {
        try {
          const pole = (it.poleTypeId || "").toString();
          const resName = (it.resName || "").toString();
          if (nodeName && pole && pole.toLowerCase().includes(nodeName.toLowerCase())) return true;
          if (nodeName && resName && resName.toLowerCase().includes(nodeName.toLowerCase())) return true;
        } catch (e) {
          return false;
        }
        return false;
      });

      const match = matchIndex >= 0 ? relatedData[matchIndex] : relatedData[0];
      mainDesc = match?.resName || match?.res_name || nodeName;
      mainUnitPrice = extractUnitPrice(match);
      mainEstimateQtyOld =
        match?.estimateQtyOld != null
          ? match.estimateQtyOld
          : match?.estimateQty != null
          ? match.estimateQty
          : 0;
      mainTolerance = match?.tolerance != null ? match.tolerance : "";
      mainUom = match?.uom || mainUom;
      mainResCd = match?.id?.resCd ?? null;
      mainDeptId = match?.id?.deptId ?? null;
      mainLineSectionTypeId = match?.id?.lineSectionTypeId ?? null;
      mainResType = match?.resType || null;
      matchedRelatedIndex = matchIndex >= 0 ? matchIndex : null;
    }

    updatedMaterials.push({
      code: nodeId,
      description: mainDesc || nodeName,
      qty: 1,
      unitPrice: mainUnitPrice,
      tot: (Number(mainUnitPrice) || 0) * 1,
      uom: mainUom,
      resCd: mainResCd,
      resType: mainResType,
      deptId: mainDeptId,
      lineSectionTypeId: mainLineSectionTypeId,
      estimateQtyOld: mainEstimateQtyOld,
      tolerance: mainTolerance,
    });
  }

  if (Array.isArray(relatedData) && relatedData.length > 0) {
    const mainIndex = updatedMaterials.findIndex(
      (material) => material.code === nodeId
    );
    const relatedToProcess =
      matchedRelatedIndex != null
        ? relatedData.filter((_, index) => index !== matchedRelatedIndex)
        : relatedData;

    relatedToProcess.forEach((item) => {
      const itemDeptStr = (item?.id?.deptId ?? item?.DEPT_ID ?? item?.deptId ?? "").toString();
      if (itemDeptStr !== "4") return;

      const relatedCode = `${item.id?.lineSectionTypeId ?? nodeId}_${item.id?.resCd ?? ""}_${item.id?.deptId ?? ""}`;
      const existingRelatedIndex = updatedMaterials.findIndex(
        (material) => material.code === relatedCode
      );
      const qty = item.estimateQty != null ? Number(item.estimateQty) : 1;
      const unitPrice = extractUnitPrice(item);
      const tot = unitPrice * qty;

      const itemResCd = String(item.id?.resCd ?? "").trim();
      const itemLsId = item.id?.lineSectionTypeId ?? null;
      const itemDept = item.id?.deptId ?? null;

      let mergedToMain = false;
      if (mainIndex !== -1) {
        const mainMat = updatedMaterials[mainIndex];
        const mainResCd = String(mainMat.resCd ?? "").trim();
        const mainLsId = mainMat.lineSectionTypeId ?? null;
        const mainDept = mainMat.deptId ?? null;
        if (
          mainResCd &&
          itemResCd &&
          mainResCd === itemResCd &&
          (mainLsId == null || itemLsId == null || String(mainLsId) === String(itemLsId)) &&
          (mainDept == null || itemDept == null || String(mainDept) === String(itemDept))
        ) {
          const addEstimateQtyOld =
            item.estimateQtyOld != null
              ? Number(item.estimateQtyOld)
              : item.estimateQty != null
              ? Number(item.estimateQty)
              : 0;
          updatedMaterials[mainIndex] = {
            ...mainMat,
            qty: (mainMat.qty || 0) + qty,
            tot: (mainMat.tot || 0) + tot,
            estimateQtyOld: (mainMat.estimateQtyOld || 0) + addEstimateQtyOld,
            tolerance: mainMat.tolerance || (item.tolerance != null ? item.tolerance : ""),
          };
          mergedToMain = true;
        }
      }

      if (mergedToMain) return;

      if (existingRelatedIndex !== -1) {
        const existing = updatedMaterials[existingRelatedIndex];
        const addEstimateQtyOld =
          item.estimateQtyOld != null
            ? Number(item.estimateQtyOld)
            : item.estimateQty != null
            ? Number(item.estimateQty)
            : 0;
        const newEstimateQtyOld = (existing.estimateQtyOld || 0) + addEstimateQtyOld;
        const newTolerance = existing.tolerance || (item.tolerance != null ? item.tolerance : "");

        updatedMaterials[existingRelatedIndex] = {
          ...existing,
          qty: (existing.qty || 0) + qty,
          unitPrice,
          tot: (existing.tot || 0) + tot,
          estimateQtyOld: newEstimateQtyOld,
          tolerance: newTolerance,
        };
      } else {
        updatedMaterials.push({
          code: relatedCode,
          description: item.resName || `Related item for ${nodeName}`,
          qty,
          unitPrice,
          tot,
          uom: item.uom || "NOS",
          resCd: item.id?.resCd,
          resType: item.resType || null,
          deptId: item.id?.deptId,
          lineSectionTypeId: item.id?.lineSectionTypeId,
          estimateQtyOld:
            item.estimateQtyOld != null
              ? item.estimateQtyOld
              : item.estimateQty != null
              ? item.estimateQty
              : 0,
          tolerance: item.tolerance != null ? item.tolerance : "",
        });
      }
    });
  }

  return updatedMaterials;
};
