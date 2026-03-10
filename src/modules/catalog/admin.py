from django.contrib import admin

from src.modules.catalog.models import Brand, Category, Product, ProductModel


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "shop", "created_at")
    list_filter = ("shop",)
    search_fields = ("name",)


@admin.register(Brand)
class BrandAdmin(admin.ModelAdmin):
    list_display = ("name", "shop", "created_at")
    list_filter = ("shop",)
    search_fields = ("name",)
    filter_horizontal = ("categories",)


@admin.register(ProductModel)
class ProductModelAdmin(admin.ModelAdmin):
    list_display = ("name", "brand", "shop", "created_at")
    list_filter = ("shop", "brand")
    search_fields = ("name", "brand__name")


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "barcode", "product_type", "price", "category", "shop", "created_at")
    list_filter = ("shop", "product_type", "category")
    search_fields = ("name", "barcode")
    raw_id_fields = ("product_model",)
