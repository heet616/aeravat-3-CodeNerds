#!/usr/bin/env python3
"""
Aggregate SPL XML prescription files from ZIPs into a single JSON.

Usage:
  python prescription_aggregator.py --input prescription --output prescription/prescriptions_aggregated.json

The script will:
 - Walk the input directory for .zip files and any existing .xml files
 - Extract XML files from zips
 - Parse key sections (Indications, Dosage, Contraindications, Warnings, Adverse Reactions,
   Mechanism of Action, Clinical Pharmacology, How Supplied, Storage, Patient Counseling)
 - Produce a JSON array with one object per product/xml
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import tempfile
import zipfile
import xml.etree.ElementTree as ET
from typing import Dict, List, Optional

NS = {"hl7": "urn:hl7-org:v3"}


def find_text_in_elem(elem) -> str:
    if elem is None:
        return ""
    parts: List[str] = []
    # collect paragraph and text nodes
    for p in elem.findall('.//hl7:paragraph', NS):
        text = ''.join(p.itertext()).strip()
        if text:
            parts.append(text)
    # fallback: collect any text children
    if not parts:
        text = ''.join(elem.itertext()).strip()
        if text:
            parts.append(text)
    return "\n\n".join(parts)


def extract_sections(root: ET.Element) -> Dict[str, str]:
    out: Dict[str, str] = {}
    # Search for all section elements
    for section in root.findall('.//hl7:section', NS):
        # title
        title_elem = section.find('hl7:title', NS)
        title = (title_elem.text or "").strip() if title_elem is not None else ""

        # code displayName
        code_elem = section.find('hl7:code', NS)
        code_dn = code_elem.get('displayName') if code_elem is not None else None

        key = None
        t = (title + ' ' + (code_dn or '')).upper()
        if 'INDICATION' in t or 'INDICATIONS' in t:
            key = 'indications_and_usage'
        elif 'DOSAGE' in t or 'ADMINISTRATION' in t:
            key = 'dosage_and_administration'
        elif 'CONTRAINDICATION' in t:
            key = 'contraindications'
        elif 'WARNINGS' in t or 'PRECAUTIONS' in t or 'WARNING' in t:
            key = 'warnings_and_precautions'
        elif 'ADVERSE' in t or 'REACTION' in t:
            key = 'adverse_reactions'
        elif 'MECHANISM' in t or 'MECHANISM OF ACTION' in t:
            key = 'mechanism_of_action'
        elif 'PHARMACOLOGY' in t or 'PHARMACOKINET' in t:
            key = 'clinical_pharmacology'
        elif 'HOW SUPPLIED' in t or 'STORAGE' in t or 'STORAGE AND HANDLING' in t:
            key = 'how_supplied_and_storage'
        elif 'PATIENT' in t or 'COUNSEL' in t:
            key = 'patient_counseling_information'

        if key is None:
            # skip unrecognized sections
            continue

        text = find_text_in_elem(section)
        if text:
            out[key] = text

    return out


def parse_spl_xml(xml_path: str) -> Optional[Dict]:
    try:
        tree = ET.parse(xml_path)
    except Exception:
        return None
    root = tree.getroot()

    # product id and name
    product_name = None
    product_id = None
    effective_time = None
    set_id_elem = root.find('.//hl7:setId', NS)
    if set_id_elem is not None:
        product_id = set_id_elem.get('root')

    eff_elem = root.find('.//hl7:effectiveTime', NS)
    if eff_elem is not None:
        effective_time = eff_elem.get('value')

    name_elem = root.find('.//hl7:manufacturedProduct//hl7:name', NS)
    if name_elem is None:
        name_elem = root.find('.//hl7:manufacturedProduct/hl7:manufacturedProduct/hl7:name', NS)
    if name_elem is not None:
        product_name = ''.join(name_elem.itertext()).strip()

    sections = extract_sections(root)

    return {
        'product_id': product_id,
        'name': product_name,
        'effective_time': effective_time,
        'sections': sections,
        'source_xml': os.path.basename(xml_path),
    }


def collect_xml_files(input_dir: str) -> List[str]:
    xml_files: List[str] = []
    # walk for .xml files
    for root, _, files in os.walk(input_dir):
        for f in files:
            if f.lower().endswith('.xml'):
                xml_files.append(os.path.join(root, f))

    # find zip files and extract xmls
    for root_dir, _, files in os.walk(input_dir):
        for f in files:
            if f.lower().endswith('.zip'):
                zip_path = os.path.join(root_dir, f)
                tmp = tempfile.mkdtemp(prefix='splzip_')
                try:
                    with zipfile.ZipFile(zip_path, 'r') as z:
                        for zi in z.namelist():
                            if zi.lower().endswith('.xml'):
                                try:
                                    z.extract(zi, tmp)
                                    extracted = os.path.join(tmp, zi)
                                    # normalize path
                                    extracted_norm = os.path.normpath(extracted)
                                    if os.path.exists(extracted_norm):
                                        xml_files.append(extracted_norm)
                                except Exception:
                                    continue
                except zipfile.BadZipFile:
                    shutil.rmtree(tmp, ignore_errors=True)
                    continue

    return xml_files


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', '-i', default='prescription', help='Input folder containing zips/xmls')
    parser.add_argument('--output', '-o', default=os.path.join('prescription', 'prescriptions_aggregated.json'))
    args = parser.parse_args()

    input_dir = args.input
    output_file = args.output

    if not os.path.isdir(input_dir):
        print(f'Input directory not found: {input_dir}')
        return

    xml_files = collect_xml_files(input_dir)
    print(f'Found {len(xml_files)} xml files to parse')

    aggregated = []
    for xml in xml_files:
        parsed = parse_spl_xml(xml)
        if parsed:
            aggregated.append(parsed)

    os.makedirs(os.path.dirname(output_file), exist_ok=True)
    with open(output_file, 'w', encoding='utf-8') as fh:
        json.dump(aggregated, fh, indent=2, ensure_ascii=False)

    print(f'Wrote aggregated JSON with {len(aggregated)} entries to {output_file}')


if __name__ == '__main__':
    main()
