
import type { Language } from '@/hooks/use-language';

export type TranslationKey =
  | 'ADD_NEW' | 'ADD_GROUP' | 'ADD_ITEM' | 'ADD_OPTION' | 'ADD_VARIATION'
  | 'ACTIONS' | 'ADJUSTMENT_TYPE'
  | 'BULK_EDIT_ITEMS_TITLE' | 'BULK_EDIT_ITEMS_DESC' | 'BULK_EDIT_OPTIONS_TITLE' | 'BULK_EDIT_OPTIONS_DESC'
  | 'BULK_EDIT_PRICES_TITLE' | 'BULK_EDIT_PRICES_DESC' | 'BULK_EDIT_OPTION_PRICES_TITLE' | 'BULK_EDIT_OPTION_PRICES_DESC'
  | 'BULK_MOVE_ITEMS_TITLE' | 'BULK_MOVE_ITEMS_DESC'
  | 'CANCEL' | 'CHOICE_GROUPS' | 'CHOICE_GROUPS_MANAGEMENT' | 'CHOICE_GROUPS_MANAGEMENT_DESC'
  | 'CLEAR_ALL' | 'CREATE_GROUP' | 'DASHBOARD' | 'DECREASE' | 'DELETE' | 'DELETED' | 'DELETE_GROUP' | 'DESCRIPTION_EN' | 'DESCRIPTION_TH' | 'DESTINATION_SECTION'
  | 'DISHES' | 'DISH_NAME'
  | 'EDIT_GROUP' | 'EDIT_HOURS' | 'EDIT_IN_TABLE' | 'EDIT_ITEM' | 'EDIT_PRICES' | 'EXPORT_GROUPS' | 'EXPORT_MENU'
  | 'FIXED_AMOUNT' | 'GROUPS' | 'GROUP_NAME_EN' | 'GROUP_NAME_TH' | 'HIDDEN' | 'IMPORT_CSV' | 'IMPORT_GROUPS' | 'INCREASE'
  | 'MANAGE_VISIBILITY' | 'MAX_CHOICES' | 'MENU_MANAGEMENT' | 'MIN_CHOICES'
  | 'MOVE_ITEMS' | 'MOVE_TO_SECTION' | 'MOVE_TO_TRASH'
  | 'NAME_EN' | 'NAME_TH'
  | 'OPENING_TIMES' | 'OPTIONS' | 'OPTION_NAME_EN' | 'OPTION_NAME_TH'
  | 'PERCENTAGE' | 'PRICE' | 'REPORTS' | 'REQUEST_CHANGES' | 'RESTAURANT' | 'RESTORE'
  | 'SAVE_CHANGES' | 'SEARCH_GROUPS_PLACEHOLDER' | 'SEARCH_ITEMS_PLACEHOLDER' | 'SECTION' | 'SECTIONS'
  | 'SELECT_ALL' | 'SELECTED' | 'SETTINGS' | 'ORDERS'
  | 'TRASH' | 'TRASH_TITLE' | 'TRASH_DESC'
  | 'UPDATE'
  | 'VALUE_TYPE' | 'VISIBLE'
  | 'ARE_YOU_SURE' | 'CONFIRM_DELETE_ITEM_DESC' | 'CONFIRM_DELETE_GROUP_DESC'
  | 'CONFIRM_BULK_DELETE_ITEMS_DESC' | 'CONFIRM_BULK_DELETE_GROUPS_DESC'
  | 'CONFIRM_BULK_DELETE_OPTIONS_DESC'
  | 'NO_CHANGES_TO_SAVE' | 'NO_GROUPS_FOUND' | 'NO_ITEMS_IN_SECTION'
  | 'UNDO' | 'ACTION_PERFORMED'
  ;

type TranslationDict = Record<TranslationKey, Record<Exclude<Language, 'both'>, string>>;

export const translations: TranslationDict = {
  ADD_GROUP: { en: 'Add Group', th: 'เพิ่มกลุ่ม' },
  ADD_ITEM: { en: 'Add Item', th: 'เพิ่มรายการ' },
  ADD_NEW: { en: 'ADD NEW', th: 'เพิ่มใหม่' },
  ADD_OPTION: { en: 'Add Option', th: 'เพิ่มตัวเลือก' },
  ADD_VARIATION: { en: 'Add Variation', th: 'เพิ่มรูปแบบ' },
  ACTIONS: { en: 'Actions', th: 'การกระทำ' },
  ADJUSTMENT_TYPE: { en: 'Adjustment Type', th: 'ประเภทการปรับ' },
  ARE_YOU_SURE: { en: 'Are you sure?', th: 'คุณแน่ใจหรือไม่?' },
  BULK_EDIT_ITEMS_TITLE: { en: 'Bulk Edit Items', th: 'แก้ไขรายการหลายรายการ' },
  BULK_EDIT_ITEMS_DESC: { en: 'Quickly edit details for the {count} selected items.', th: 'แก้ไขรายละเอียดสำหรับ {count} รายการที่เลือกอย่างรวดเร็ว' },
  BULK_EDIT_OPTIONS_TITLE: { en: 'Bulk Edit Options', th: 'แก้ไขตัวเลือกหลายรายการ' },
  BULK_EDIT_OPTIONS_DESC: { en: 'Quickly edit details for the {count} selected options.', th: 'แก้ไขรายละเอียดสำหรับ {count} ตัวเลือกที่เลือกอย่างรวดเร็ว' },
  BULK_EDIT_PRICES_TITLE: { en: 'Bulk Edit Prices', th: 'แก้ไขราคาหลายรายการ' },
  BULK_EDIT_PRICES_DESC: { en: 'Adjust prices for all variations of the {count} selected items.', th: 'ปรับราคาสำหรับทุกรูปแบบของ {count} รายการที่เลือก' },
  BULK_EDIT_OPTION_PRICES_TITLE: { en: 'Bulk Edit Option Prices', th: 'แก้ไขราคาตัวเลือกหลายรายการ' },
  BULK_EDIT_OPTION_PRICES_DESC: { en: 'Adjust prices for the {count} selected options.', th: 'ปรับราคาสำหรับ {count} ตัวเลือกที่เลือก' },
  BULK_MOVE_ITEMS_TITLE: { en: 'Move Items to Section', th: 'ย้ายรายการไปยังหมวดหมู่' },
  BULK_MOVE_ITEMS_DESC: { en: 'Move the {count} selected items to a new menu section.', th: 'ย้าย {count} รายการที่เลือกไปยังหมวดหมู่เมนูใหม่' },
  CANCEL: { en: 'Cancel', th: 'ยกเลิก' },
  CHOICE_GROUPS: { en: 'Choice Groups', th: 'กลุ่มตัวเลือก' },
  CHOICE_GROUPS_MANAGEMENT: { en: 'Choice Groups Management', th: 'จัดการกลุ่มตัวเลือก' },
  CHOICE_GROUPS_MANAGEMENT_DESC: { en: 'Manage your topping and choice groups here.', th: 'จัดการท็อปปิ้งและกลุ่มตัวเลือกของคุณที่นี่' },
  CLEAR_ALL: { en: 'Clear All', th: 'ล้างทั้งหมด' },
  CONFIRM_DELETE_ITEM_DESC: { en: 'This will move "{name}" to the trash. You can restore it later.', th: 'การดำเนินการนี้จะย้าย "{name}" ไปที่ถังขยะ คุณสามารถกู้คืนได้ในภายหลัง' },
  CONFIRM_DELETE_GROUP_DESC: { en: 'This will move the choice group "{name}" to the trash. You can restore it later.', th: 'การดำเนินการนี้จะย้ายกลุ่มตัวเลือก "{name}" ไปที่ถังขยะ คุณสามารถกู้คืนได้ในภายหลัง' },
  CONFIRM_BULK_DELETE_ITEMS_DESC: { en: 'This will move {count} item(s) to the trash. You can restore them later.', th: 'การดำเนินการนี้จะย้าย {count} รายการไปที่ถังขยะ คุณสามารถกู้คืนได้ในภายหลัง' },
  CONFIRM_BULK_DELETE_GROUPS_DESC: { en: 'This will move {count} choice group(s) to the trash. You can restore them later.', th: 'การดำเนินการนี้จะย้าย {count} กลุ่มตัวเลือกไปที่ถังขยะ คุณสามารถกู้คืนได้ในภายหลัง' },
  CONFIRM_BULK_DELETE_OPTIONS_DESC: { en: 'This will delete {count} option(s). This action is undoable.', th: 'การดำเนินการนี้จะลบ {count} ตัวเลือก การกระทำนี้สามารถยกเลิกได้' },
  CREATE_GROUP: { en: 'Create Group', th: 'สร้างกลุ่ม' },
  DASHBOARD: { en: 'Dashboard', th: 'แดชบอร์ด' },
  DECREASE: { en: 'Decrease', th: 'ลด' },
  DELETE: { en: 'Delete', th: 'ลบ' },
  DELETED: { en: 'Deleted', th: 'ลบเมื่อ' },
  DELETE_GROUP: { en: 'Delete Group', th: 'ลบกลุ่ม' },
  DESCRIPTION_EN: { en: 'Description (EN)', th: 'คำอธิบาย (อังกฤษ)' },
  DESCRIPTION_TH: { en: 'Description (TH)', th: 'คำอธิบาย (ไทย)' },
  DESTINATION_SECTION: { en: 'Destination Section', th: 'หมวดหมู่ปลายทาง' },
  DISHES: { en: 'Dishes', th: 'อาหาร' },
  DISH_NAME: { en: 'Dish Name', th: 'ชื่ออาหาร' },
  EDIT_GROUP: { en: 'Edit Group', th: 'แก้ไขกลุ่ม' },
  EDIT_HOURS: { en: 'EDIT HOURS', th: 'แก้ไขเวลา' },
  EDIT_IN_TABLE: { en: 'Edit in Table', th: 'แก้ไขในตาราง' },
  EDIT_ITEM: { en: 'Edit Dish', th: 'แก้ไขอาหาร' },
  EDIT_PRICES: { en: 'Edit Prices', th: 'แก้ไขราคา' },
  EXPORT_GROUPS: { en: 'Export Groups', th: 'ส่งออกกลุ่ม' },
  EXPORT_MENU: { en: 'Export Menu', th: 'ส่งออกเมนู' },
  FIXED_AMOUNT: { en: 'Fixed Amount (฿)', th: 'จำนวนคงที่ (฿)' },
  GROUPS: { en: 'Groups', th: 'กลุ่ม' },
  GROUP_NAME_EN: { en: 'Group Name (EN)', th: 'ชื่อกลุ่ม (อังกฤษ)' },
  GROUP_NAME_TH: { en: 'Group Name (TH)', th: 'ชื่อกลุ่ม (ไทย)' },
  HIDDEN: { en: 'HIDDEN', th: 'ซ่อน' },
  IMPORT_CSV: { en: 'Import CSV', th: 'นำเข้า CSV' },
  IMPORT_GROUPS: { en: 'Import Groups', th: 'นำเข้ากลุ่ม' },
  INCREASE: { en: 'Increase', th: 'เพิ่ม' },
  MANAGE_VISIBILITY: { en: 'Manage Visibility', th: 'จัดการการแสดงผล' },
  MAX_CHOICES: { en: 'Maximum Choices', th: 'จำนวนตัวเลือกสูงสุด' },
  MENU_MANAGEMENT: { en: 'Menu Management', th: 'จัดการเมนู' },
  MIN_CHOICES: { en: 'Minimum Choices', th: 'จำนวนตัวเลือกขั้นต่ำ' },
  MOVE_ITEMS: { en: 'Move Items', th: 'ย้ายรายการ' },
  MOVE_TO_SECTION: { en: 'Move to Section', th: 'ย้ายไปยังหมวดหมู่' },
  MOVE_TO_TRASH: { en: 'Move to Trash', th: 'ย้ายไปที่ถังขยะ' },
  NAME_EN: { en: 'Name (EN)', th: 'ชื่อ (อังกฤษ)' },
  NAME_TH: { en: 'Name (TH)', th: 'ชื่อ (ไทย)' },
  NO_CHANGES_TO_SAVE: { en: 'No changes to save.', th: 'ไม่มีการเปลี่ยนแปลงที่จะบันทึก' },
  NO_GROUPS_FOUND: { en: 'No groups found.', th: 'ไม่พบกลุ่ม' },
  NO_ITEMS_IN_SECTION: { en: 'No items in this section.', th: 'ไม่มีรายการในหมวดหมู่นี้' },
  OPENING_TIMES: { en: 'Opening Times', th: 'เวลาทำการ' },
  OPTIONS: { en: 'Options', th: 'ตัวเลือก' },
  OPTION_NAME_EN: { en: 'Option Name (EN)', th: 'ชื่อตัวเลือก (อังกฤษ)' },
  OPTION_NAME_TH: { en: 'Option Name (TH)', th: 'ชื่อตัวเลือก (ไทย)' },
  ORDERS: { en: 'Orders', th: 'คำสั่งซื้อ' },
  PERCENTAGE: { en: 'Percentage (%)', th: 'เปอร์เซ็นต์ (%)' },
  PRICE: { en: 'Price', th: 'ราคา' },
  REPORTS: { en: 'Reports', th: 'รายงาน' },
  REQUEST_CHANGES: { en: 'Request Changes', th: 'ขอการเปลี่ยนแปลง' },
  RESTAURANT: { en: 'Restaurant', th: 'ร้านอาหาร' },
  RESTORE: { en: 'Restore', th: 'กู้คืน' },
  SAVE_CHANGES: { en: 'Save Changes', th: 'บันทึกการเปลี่ยนแปลง' },
  SEARCH_GROUPS_PLACEHOLDER: { en: 'Search groups...', th: 'ค้นหากลุ่ม...' },
  SEARCH_ITEMS_PLACEHOLDER: { en: 'Search menu items...', th: 'ค้นหารายการเมนู...' },
  SECTION: { en: 'Section', th: 'หมวดหมู่' },
  SECTIONS: { en: 'Sections', th: 'หมวดหมู่' },
  SELECT_ALL: { en: 'Select All', th: 'เลือกทั้งหมด' },
  SELECTED: { en: 'selected', th: 'ที่เลือก' },
  SETTINGS: { en: 'Settings', th: 'การตั้งค่า' },
  TRASH: { en: 'Trash', th: 'ถังขยะ' },
  TRASH_TITLE: { en: 'Trash', th: 'ถังขยะ' },
  TRASH_DESC: { en: 'Restore or permanently delete items here.', th: 'กู้คืนหรือลบรายการอย่างถาวรที่นี่' },
  UNDO: { en: 'Undo', th: 'เลิกทำ' },
  ACTION_PERFORMED: { en: 'Action Performed', th: 'ดำเนินการแล้ว' },
  UPDATE: { en: 'Update', th: 'อัปเดต' },
  VALUE_TYPE: { en: 'Value Type', th: 'ประเภทค่า' },
  VISIBLE: { en: 'VISIBLE', th: 'แสดง' },
};
